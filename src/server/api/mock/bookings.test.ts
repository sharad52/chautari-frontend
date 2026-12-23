import { describe, expect, it } from 'vitest';
import { BackendError } from '../errors';
import type { BackendApi } from '../types';
import { createMockApi } from '.';
import { totp } from './totp';

const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const visitor = { email: 'visitor@mock.test', password: 'visitor password 1' };
const other = { email: 'other@mock.test', password: visitor.password };
const admin = { email: 'owner@mock.test', password: 'owner password 12' };
const MIN = 60_000;
const lead = {
  fullName: 'Asha Trekker',
  email: 'asha@example.com',
  phone: '+447700900123',
  country: 'GB',
};

function setup() {
  let now = Date.parse('2026-12-22T10:00:00Z');
  const clock = {
    now: () => new Date(now),
    advance: (ms: number) => {
      now += ms;
    },
  };
  const api: BackendApi = createMockApi({
    env: {
      visitor: { ...visitor, extraEmails: [other.email] },
      admin: { ...admin, totpSecret: SECRET, mfaEnrolled: true },
      faults: '',
    },
    now: clock.now,
    today: () => '2026-12-22',
  });
  return { api, clock };
}

const caught = async (p: Promise<unknown>) => {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  if (!(e instanceof BackendError)) throw new Error(`expected BackendError, got ${String(e)}`);
  return e;
};

const login = async (api: BackendApi, who = visitor) => (await api.auth.login(who)).accessToken;

async function adminToken(api: BackendApi, clock: ReturnType<typeof setup>['clock']) {
  const { mfaToken } = await api.adminAuth.login(admin);
  const s = await api.adminAuth.mfaVerify({ mfaToken, code: totp(SECRET, clock.now()) });
  return s.accessToken;
}

/** A published package and an open date where `people` may book. */
async function bookable(api: BackendApi, people: number) {
  const page = await api.public.listPackages({ pageSize: 100 });
  for (const summary of page.items) {
    const p = await api.public.getPackage(summary.slug);
    if (!p) continue;
    for (const d of p.departures) {
      const smallest = Math.max(1, p.groupSize.min - (d.seatsTotal - d.seatsLeft));
      if (
        d.status === 'open' &&
        d.startDate > '2026-12-22' &&
        smallest <= people &&
        people <= Math.min(d.seatsLeft, p.groupSize.max)
      ) {
        return { pkg: p, departure: d };
      }
    }
  }
  throw new Error('no bookable date in the seed');
}

async function seatsLeft(api: BackendApi, slug: string, departureId: string) {
  const p = await api.public.getPackage(slug);
  return p?.departures.find((d) => d.id === departureId)?.seatsLeft;
}

async function book(api: BackendApi, token: string, people = 2, key = crypto.randomUUID()) {
  const { pkg, departure } = await bookable(api, people);
  const quote = await api.bookings.quote(token, {
    packageId: pkg.id,
    departureId: departure.id,
    people,
  });
  const booking = await api.bookings.create(token, { quoteId: quote.id, leadTraveller: lead }, key);
  return { pkg, departure, quote, booking };
}

describe('mock quotes', () => {
  it('prices the trip from the package, never from the request', async () => {
    const { api } = setup();
    const token = await login(api);
    const { pkg, departure } = await bookable(api, 2);
    const quote = await api.bookings.quote(token, {
      packageId: pkg.id,
      departureId: departure.id,
      people: 2,
    });
    expect(quote.pricePerPerson).toEqual(pkg.pricePerPerson);
    expect(quote.total).toEqual({
      amount: pkg.pricePerPerson.amount * 2,
      currency: pkg.pricePerPerson.currency,
    });
    expect(Date.parse(quote.expiresAt) - Date.parse('2026-12-22T10:00:00Z')).toBe(15 * MIN);
  });

  it('refuses a price, a total or a visitor id in the request (422), it does not ignore them', async () => {
    const { api } = setup();
    const token = await login(api);
    const { pkg, departure } = await bookable(api, 1);
    const base = { packageId: pkg.id, departureId: departure.id, people: 1 };
    for (const extra of [
      { pricePerPerson: { amount: 1, currency: 'NPR' } },
      { total: { amount: 1, currency: 'NPR' } },
      { visitorId: crypto.randomUUID() },
    ]) {
      const e = await caught(api.bookings.quote(token, { ...base, ...extra }));
      expect(e.status).toBe(422);
    }
    const quote = await api.bookings.quote(token, base);
    const e = await caught(
      api.bookings.create(
        token,
        { quoteId: quote.id, leadTraveller: lead, ...{ total: { amount: 1, currency: 'NPR' } } },
        crypto.randomUUID(),
      ),
    );
    expect(e.status).toBe(422);
  });

  it('needs a signed-in visitor; an admin token is refused', async () => {
    const { api, clock } = setup();
    const { pkg, departure } = await bookable(api, 1);
    const input = { packageId: pkg.id, departureId: departure.id, people: 1 };
    expect((await caught(api.bookings.quote('nope', input))).status).toBe(401);
    expect((await caught(api.bookings.quote(await adminToken(api, clock), input))).status).toBe(
      403,
    );
  });

  it('refuses too many people (409 not_enough_seats) and a date from another package', async () => {
    const { api } = setup();
    const token = await login(api);
    const { pkg, departure } = await bookable(api, 1);
    if (departure.seatsLeft < pkg.groupSize.max) {
      const e = await caught(
        api.bookings.quote(token, {
          packageId: pkg.id,
          departureId: departure.id,
          people: departure.seatsLeft + 1,
        }),
      );
      expect(e.code).toBe('not_enough_seats');
    }
    const e = await caught(
      api.bookings.quote(token, {
        packageId: pkg.id,
        departureId: crypto.randomUUID(),
        people: 1,
      }),
    );
    expect(e.status).toBe(422);
  });
});

describe('mock bookings', () => {
  it('holds the seats; the same key and body give the same booking, another body 409', async () => {
    const { api } = setup();
    const token = await login(api);
    const { pkg, departure } = await bookable(api, 2);
    const before = await seatsLeft(api, pkg.slug, departure.id);
    const quote = await api.bookings.quote(token, {
      packageId: pkg.id,
      departureId: departure.id,
      people: 2,
    });
    const key = crypto.randomUUID();
    const first = await api.bookings.create(token, { quoteId: quote.id, leadTraveller: lead }, key);
    const again = await api.bookings.create(token, { quoteId: quote.id, leadTraveller: lead }, key);
    expect(again.bookingNumber).toBe(first.bookingNumber);
    expect(first).toMatchObject({ status: 'pending_payment', total: quote.total, people: 2 });
    expect(first.bookingNumber).toMatch(/^HST-[A-HJ-NP-Z2-9]{6}$/);
    expect(await seatsLeft(api, pkg.slug, departure.id)).toBe((before ?? 0) - 2);
    expect((await api.bookings.listMine(token, {})).total).toBe(1);

    const changed = await caught(
      api.bookings.create(
        token,
        { quoteId: quote.id, leadTraveller: { ...lead, fullName: 'Someone Else' } },
        key,
      ),
    );
    expect(changed).toMatchObject({ status: 409, code: 'idempotency_mismatch' });
    // A quote books once: a new key on the same quote is refused.
    const reused = await caught(
      api.bookings.create(token, { quoteId: quote.id, leadTraveller: lead }, crypto.randomUUID()),
    );
    expect(reused.code).toBe('quote_expired');
  });

  it('refuses an expired quote', async () => {
    const { api, clock } = setup();
    const token = await login(api);
    const { pkg, departure } = await bookable(api, 1);
    const quote = await api.bookings.quote(token, {
      packageId: pkg.id,
      departureId: departure.id,
      people: 1,
    });
    clock.advance(15 * MIN + 1);
    const fresh = await login(api);
    const e = await caught(
      api.bookings.create(fresh, { quoteId: quote.id, leadTraveller: lead }, crypto.randomUUID()),
    );
    expect(e).toMatchObject({ status: 409, code: 'quote_expired' });
  });

  it('refuses a date the owner cancelled after the quote', async () => {
    const { api, clock } = setup();
    const token = await login(api);
    const { pkg, departure } = await bookable(api, 1);
    const quote = await api.bookings.quote(token, {
      packageId: pkg.id,
      departureId: departure.id,
      people: 1,
    });
    const owner = await adminToken(api, clock);
    const d = (await api.admin.departures.list(owner, pkg.id)).find((x) => x.id === departure.id);
    if (!d) throw new Error('departure missing');
    await api.admin.departures.update(owner, d.id, {
      startDate: d.startDate,
      seatsTotal: d.seatsTotal,
      status: 'cancelled',
      version: d.version,
    });
    const e = await caught(
      api.bookings.create(token, { quoteId: quote.id, leadTraveller: lead }, crypto.randomUUID()),
    );
    expect(e.code).toBe('departure_cancelled');
  });

  it("answers 404 for another visitor's booking, exactly like an unknown number", async () => {
    const { api } = setup();
    const owner = await login(api);
    const { booking } = await book(api, owner);
    const stranger = await login(api, other);
    const theirs = await caught(api.bookings.getMine(stranger, booking.bookingNumber));
    const unknown = await caught(api.bookings.getMine(stranger, 'HST-ZZZZZZ'));
    expect([theirs.status, theirs.code]).toEqual([unknown.status, unknown.code]);
    expect(theirs.status).toBe(404);
    for (const call of [
      api.bookings.cancel(stranger, booking.bookingNumber),
      api.bookings.requestCancellation(stranger, booking.bookingNumber, { reason: 'x' }),
      api.payments.start(stranger, { bookingNumber: booking.bookingNumber }, crypto.randomUUID()),
    ]) {
      expect((await caught(call)).status).toBe(404);
    }
    expect((await api.bookings.listMine(stranger, {})).total).toBe(0);
  });

  it('expires an unpaid booking when the hold lapses and gives the seats back', async () => {
    const { api, clock } = setup();
    const token = await login(api);
    const { pkg, departure, booking } = await book(api, token, 1);
    const held = await seatsLeft(api, pkg.slug, departure.id);
    expect(booking.holdExpiresAt).toBe(
      new Date(Date.parse(booking.createdAt) + 30 * MIN).toISOString(),
    );
    clock.advance(30 * MIN + 1);
    expect(await seatsLeft(api, pkg.slug, departure.id)).toBe((held ?? 0) + 1);
    const fresh = await login(api);
    expect((await api.bookings.getMine(fresh, booking.bookingNumber)).status).toBe('expired');
  });

  it('lets the visitor cancel only while unpaid, and ask to cancel only once confirmed', async () => {
    const { api, clock } = setup();
    const token = await login(api);
    const { booking } = await book(api, token, 1);
    expect(
      (
        await caught(
          api.bookings.requestCancellation(token, booking.bookingNumber, { reason: 'x' }),
        )
      ).code,
    ).toBe('invalid_state');
    const cancelled = await api.bookings.cancel(token, booking.bookingNumber);
    expect(cancelled.status).toBe('cancelled');

    const paid = (await book(api, token, 1)).booking;
    const start = await api.payments.start(
      token,
      { bookingNumber: paid.bookingNumber },
      crypto.randomUUID(),
    );
    await api.mockCheckout?.complete(start.paymentId, 'paid');
    expect((await caught(api.bookings.cancel(token, paid.bookingNumber))).code).toBe(
      'invalid_state',
    );
    const owner = await adminToken(api, clock);
    const current = await api.sales.bookings.get(owner, paid.id);
    await api.sales.bookings.changeStatus(owner, paid.id, {
      to: 'confirmed',
      version: current.version,
    });
    const asked = await api.bookings.requestCancellation(token, paid.bookingNumber, {
      reason: 'Family emergency',
    });
    expect(asked).toMatchObject({
      status: 'cancellation_requested',
      cancellationRequest: { reason: 'Family emergency' },
    });
  });
});

describe('mock payments', () => {
  it('starts one checkout per key and charges the stored total', async () => {
    const { api } = setup();
    const token = await login(api);
    const { booking } = await book(api, token, 2);
    const key = crypto.randomUUID();
    const a = await api.payments.start(token, { bookingNumber: booking.bookingNumber }, key);
    const b = await api.payments.start(token, { bookingNumber: booking.bookingNumber }, key);
    expect(b.paymentId).toBe(a.paymentId);
    expect(a.redirectUrl).toBe(`/mock-checkout/${a.paymentId}`);
    const view = await api.mockCheckout?.get(a.paymentId);
    expect(view?.amount).toEqual(booking.total);
    const withAmount = await caught(
      api.payments.start(
        token,
        { bookingNumber: booking.bookingNumber, ...{ amount: { amount: 1, currency: 'NPR' } } },
        crypto.randomUUID(),
      ),
    );
    expect(withAmount.status).toBe(422);
  });

  it('never treats the return redirect as proof of payment', async () => {
    const { api } = setup();
    const token = await login(api);
    const { booking } = await book(api, token, 1);
    const start = await api.payments.start(
      token,
      { bookingNumber: booking.bookingNumber },
      crypto.randomUUID(),
    );
    const status = await api.payments.recordReturn(start.paymentId, {
      status: 'paid',
      paid: 'true',
    });
    expect(status.status).toBe('initiated');
    expect((await api.bookings.getMine(token, booking.bookingNumber)).status).toBe(
      'pending_payment',
    );
  });

  it('a verified payment moves the booking on, books the seats, and cannot be paid twice', async () => {
    const { api } = setup();
    const token = await login(api);
    const { pkg, departure, booking } = await book(api, token, 2);
    const left = await seatsLeft(api, pkg.slug, departure.id);
    const start = await api.payments.start(
      token,
      { bookingNumber: booking.bookingNumber },
      crypto.randomUUID(),
    );
    const { returnUrl } = (await api.mockCheckout?.complete(start.paymentId, 'paid')) ?? {
      returnUrl: '',
    };
    expect(returnUrl).toContain(`booking=${booking.bookingNumber}`);
    const after = await api.bookings.getMine(token, booking.bookingNumber);
    expect(after).toMatchObject({
      status: 'pending_confirmation',
      amountPaid: booking.total,
      holdExpiresAt: null,
      payments: [{ status: 'succeeded' }],
    });
    expect(await seatsLeft(api, pkg.slug, departure.id)).toBe(left);
    const again = await caught(
      api.payments.start(token, { bookingNumber: booking.bookingNumber }, crypto.randomUUID()),
    );
    expect(again.code).toBe('invalid_state');
  });

  it('a failed payment can be tried again; a pending one keeps the booking waiting', async () => {
    const { api } = setup();
    const token = await login(api);
    const { booking } = await book(api, token, 1);
    const first = await api.payments.start(
      token,
      { bookingNumber: booking.bookingNumber },
      crypto.randomUUID(),
    );
    await api.mockCheckout?.complete(first.paymentId, 'failed');
    const second = await api.payments.start(
      token,
      { bookingNumber: booking.bookingNumber },
      crypto.randomUUID(),
    );
    await api.mockCheckout?.complete(second.paymentId, 'pending');
    const waiting = await api.bookings.getMine(token, booking.bookingNumber);
    expect(waiting.status).toBe('pending_payment');
    expect(waiting.payments.map((p) => p.status)).toEqual(['failed', 'pending']);
    expect((await caught(api.bookings.cancel(token, booking.bookingNumber))).code).toBe(
      'invalid_state',
    );
  });
});

describe('mock admin sales', () => {
  it('offers only the allowed moves and needs re-auth to cancel a confirmed booking', async () => {
    const { api, clock } = setup();
    const token = await login(api);
    const { booking } = await book(api, token, 1);
    const owner = await adminToken(api, clock);
    let b = await api.sales.bookings.get(owner, booking.id);
    expect(b.allowedTransitions).toEqual([]);
    expect(
      (
        await caught(
          api.sales.bookings.changeStatus(owner, b.id, { to: 'confirmed', version: b.version }),
        )
      ).code,
    ).toBe('invalid_state');

    const start = await api.payments.start(
      token,
      { bookingNumber: booking.bookingNumber },
      crypto.randomUUID(),
    );
    await api.mockCheckout?.complete(start.paymentId, 'paid');
    b = await api.sales.bookings.get(owner, booking.id);
    expect(b.allowedTransitions).toEqual(['confirmed', 'declined']);
    const stale = await caught(
      api.sales.bookings.changeStatus(owner, b.id, { to: 'confirmed', version: b.version - 1 }),
    );
    expect(stale.code).toBe('version_conflict');
    b = await api.sales.bookings.changeStatus(owner, b.id, { to: 'confirmed', version: b.version });
    expect(b.allowedTransitions).toEqual(['cancelled']);
    const noReauth = await caught(
      api.sales.bookings.changeStatus(owner, b.id, { to: 'cancelled', version: b.version }),
    );
    expect(noReauth).toMatchObject({ status: 403, code: 'reauth_required' });
    await api.adminAuth.reauth(owner, { password: admin.password });
    b = await api.sales.bookings.changeStatus(owner, b.id, { to: 'cancelled', version: b.version });
    expect(b.status).toBe('cancelled');
    const payments = await api.sales.payments.list(owner, {});
    expect(payments.items[0]).toMatchObject({
      bookingNumber: booking.bookingNumber,
      status: 'succeeded',
      provider: 'mock',
    });
  });

  it('lists visitors with only the minimal fields, and disabling needs re-auth and signs them out', async () => {
    const { api, clock } = setup();
    const token = await login(api);
    await book(api, token, 1);
    const owner = await adminToken(api, clock);
    const page = await api.sales.visitors.list(owner, { q: 'visitor@mock.test' });
    expect(page.total).toBe(1);
    const row = page.items[0];
    if (!row) throw new Error('missing');
    expect(Object.keys(row).sort()).toEqual(
      [
        'bookingCount',
        'country',
        'createdAt',
        'email',
        'fullName',
        'id',
        'lastLoginAt',
        'status',
      ].sort(),
    );
    expect(row.bookingCount).toBe(1);
    const detail = await api.sales.visitors.get(owner, row.id);
    expect(detail.bookingNumbers).toHaveLength(1);

    expect((await caught(api.sales.visitors.setStatus(owner, row.id, 'disable'))).code).toBe(
      'reauth_required',
    );
    await api.adminAuth.reauth(owner, { password: admin.password });
    await api.sales.visitors.setStatus(owner, row.id, 'disable');
    expect((await caught(api.auth.me(token))).status).toBe(401);
    expect((await caught(api.auth.login(visitor))).status).toBe(401);
  });

  it('refuses visitor tokens on admin calls (403)', async () => {
    const { api } = setup();
    const token = await login(api);
    expect((await caught(api.sales.bookings.list(token, {}))).status).toBe(403);
    expect((await caught(api.sales.visitors.list(token, {}))).status).toBe(403);
  });
});
