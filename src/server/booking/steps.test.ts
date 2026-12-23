import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';
import type { BookingDraft } from './draft';

const calls: string[] = [];
class Redirect extends Error {
  constructor(readonly url: string) {
    super(`redirect ${url}`);
  }
}
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
}));
vi.mock('@/server/security/csrf', () => ({
  assertSameOrigin: vi.fn(async () => void calls.push('origin')),
}));
vi.mock('@/server/session/context', () => ({ callContext: async () => ({}) }));
vi.mock('@/server/env', () => ({ serverEnv: () => ({ csrfSecret: 's'.repeat(40) }) }));
vi.mock('@/server/session/visitor', async () => {
  const errors = await import('@/server/api/errors');
  return {
    requireVisitor: vi.fn(async (path: string) => {
      calls.push(`session ${path}`);
      return { accessToken: 'tok', visitor: { id: 'visitor-1' } };
    }),
    isAuthRejection: (e: unknown) =>
      errors.isBackendError(e) && (e.status === 401 || e.status === 403),
  };
});
let draft: BookingDraft | null = null;
vi.mock('./draft', () => ({
  readDraft: vi.fn(async () => draft),
  writeDraft: vi.fn(async (d: BookingDraft) => {
    draft = d;
  }),
}));
const quote = vi.fn();
const create = vi.fn();
const getPackage = vi.fn();
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return {
    getApi: () => ({ bookings: { quote, create }, public: { getPackage } }),
    isBackendError: errors.isBackendError,
  };
});

const { runConfirm, runDetails, runQuote } = await import('./steps');
const { bookingKey } = await import('./keys');

const PKG = '11111111-1111-4111-8111-111111111111';
const DEP = '22222222-2222-4222-8222-222222222222';
const Q1 = '33333333-3333-4333-8333-333333333333';
const Q2 = '44444444-4444-4444-8444-444444444444';
const slug = 'langtang-valley-trek';
const money = (amount: number) => ({ amount, currency: 'NPR' as const });
const makeQuote = (id: string, minutes = 15) => ({
  id,
  packageId: PKG,
  departureId: DEP,
  people: 2,
  pricePerPerson: money(100),
  total: money(200),
  expiresAt: new Date(Date.now() + minutes * 60_000).toISOString(),
});
const traveller = {
  fullName: 'Asha Trekker',
  email: 'asha@example.com',
  phone: '+447700900123',
  country: 'GB',
};
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ slug, ...fields })) fd.set(k, v);
  return fd;
};
const redirectOf = async (p: Promise<unknown>) => {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  if (!(e instanceof Redirect)) throw new Error(`expected a redirect, got ${String(e)}`);
  return e.url;
};

beforeEach(() => {
  calls.length = 0;
  draft = null;
  quote.mockReset();
  create.mockReset();
  getPackage.mockReset().mockResolvedValue({
    id: PKG,
    slug,
    groupSize: { min: 1, max: 10 },
    departures: [],
  });
});

describe('runQuote', () => {
  it('checks origin then session, sends only package, date and people, and keeps the quote', async () => {
    quote.mockResolvedValue(makeQuote(Q1));
    const url = await redirectOf(
      runQuote(form({ packageId: PKG, departureId: DEP, people: '2', total: '1' })),
    );
    expect(calls).toEqual(['origin', `session /booking/${slug}`]);
    expect(quote).toHaveBeenCalledWith('tok', { packageId: PKG, departureId: DEP, people: 2 }, {});
    expect(url).toBe(`/booking/${slug}?step=details`);
    expect(draft).toMatchObject({ visitorId: 'visitor-1', slug, quote: { id: Q1 } });
  });

  it('refuses a package id that is not this page’s package, without asking the backend', async () => {
    const r = await runQuote(
      form({ packageId: '55555555-5555-4555-8555-555555555555', departureId: DEP, people: '2' }),
    );
    expect(r).toMatchObject({ status: 'error' });
    expect(quote).not.toHaveBeenCalled();
  });

  it('says why a date cannot be booked', async () => {
    quote.mockRejectedValue(new BackendError(409, 'sold_out'));
    const r = await runQuote(form({ packageId: PKG, departureId: DEP, people: '2' }));
    expect(r).toMatchObject({ status: 'error', message: expect.stringMatching(/sold out/) });
    quote.mockRejectedValue(
      new BackendError(422, 'validation', {
        fields: [{ path: 'people', code: 'below_group_minimum', message: 'x' }],
      }),
    );
    const small = await runQuote(form({ packageId: PKG, departureId: DEP, people: '1' }));
    expect(small).toMatchObject({ fieldErrors: { people: expect.stringMatching(/bigger group/) } });
  });
});

describe('runDetails', () => {
  it('sends a visitor with no draft back to the date step', async () => {
    expect(await redirectOf(runDetails(form(traveller)))).toBe(`/booking/${slug}?notice=expired`);
  });

  it('keeps the traveller in the draft and goes to the review', async () => {
    draft = { v: 1, visitorId: 'visitor-1', slug, quote: makeQuote(Q1) };
    const url = await redirectOf(runDetails(form({ ...traveller, note: 'Vegetarian' })));
    expect(url).toBe(`/booking/${slug}?step=review`);
    expect(draft).toMatchObject({ traveller, note: 'Vegetarian' });
  });
});

describe('runConfirm', () => {
  it('books with a key made from the visitor and the quote, the same for every repeat', async () => {
    draft = { v: 1, visitorId: 'visitor-1', slug, quote: makeQuote(Q1), traveller };
    create.mockResolvedValue({ bookingNumber: 'HST-7K3M9Q' });
    const url = await redirectOf(runConfirm(form({ quoteId: Q1 })));
    expect(url).toBe(`/booking/${slug}/pay?booking=HST-7K3M9Q`);
    const key = bookingKey('s'.repeat(40), 'visitor-1', Q1);
    expect(create).toHaveBeenCalledWith('tok', { quoteId: Q1, leadTraveller: traveller }, key, {});
    // Back to the review and confirm again: straight on to payment, nothing new booked.
    expect(await redirectOf(runConfirm(form({ quoteId: Q1 })))).toBe(url);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('refuses a page that shows another quote than the one held', async () => {
    draft = { v: 1, visitorId: 'visitor-1', slug, quote: makeQuote(Q1), traveller };
    expect(await redirectOf(runConfirm(form({ quoteId: Q2 })))).toBe(
      `/booking/${slug}?step=review&notice=stale`,
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('gets a fresh quote when the hold has ended, and shows it before booking', async () => {
    draft = { v: 1, visitorId: 'visitor-1', slug, quote: makeQuote(Q1, -1), traveller };
    quote.mockResolvedValue(makeQuote(Q2));
    expect(await redirectOf(runConfirm(form({ quoteId: Q1 })))).toBe(
      `/booking/${slug}?step=review&notice=renewed`,
    );
    expect(create).not.toHaveBeenCalled();
    expect(draft?.quote.id).toBe(Q2);
  });

  it('sends a sold-out date back to the date step', async () => {
    draft = { v: 1, visitorId: 'visitor-1', slug, quote: makeQuote(Q1), traveller };
    create.mockRejectedValue(new BackendError(409, 'sold_out'));
    expect(await redirectOf(runConfirm(form({ quoteId: Q1 })))).toBe(
      `/booking/${slug}?notice=sold_out`,
    );
  });

  it('sends a visitor whose session ended to login, coming back to this booking', async () => {
    draft = { v: 1, visitorId: 'visitor-1', slug, quote: makeQuote(Q1), traveller };
    create.mockRejectedValue(new BackendError(401, 'session_expired'));
    expect(await redirectOf(runConfirm(form({ quoteId: Q1 })))).toBe(
      `/login?returnTo=${encodeURIComponent(`/booking/${slug}`)}`,
    );
  });
});
