import { describe, expect, it } from 'vitest';
import {
  adminDestinationSchema,
  adminGuideSchema,
  adminPackageSchema,
  adminRouteSchema,
  destinationInputSchema,
  publicDestinationDetailSchema,
  publicGuideSchema,
  publicPackageDetailSchema,
  publicSiteSettingsSchema,
} from '@/lib/schemas';
import { BackendError } from '../errors';
import type { BackendApi } from '../types';
import { createMockApi, type MockOptions } from '.';
import { seedId } from './ids';
import { totp } from './totp';

const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const visitorCreds = { email: 'visitor@mock.test', password: 'visitor password 1' };
const adminCreds = { email: 'owner@mock.test', password: 'owner password 12' };

function setup(overrides: Partial<MockOptions['env']> = {}) {
  let now = Date.parse('2026-12-22T10:00:00Z');
  const clock = {
    now: () => new Date(now),
    advance: (ms: number) => {
      now += ms;
    },
  };
  const api: BackendApi = createMockApi({
    env: {
      visitor: visitorCreds,
      admin: { ...adminCreds, totpSecret: SECRET, mfaEnrolled: true },
      faults: '',
      ...overrides,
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

async function adminSession(api: BackendApi, clock: ReturnType<typeof setup>['clock']) {
  const challenge = await api.adminAuth.login(adminCreds);
  return api.adminAuth.mfaVerify({ mfaToken: challenge.mfaToken, code: totp(SECRET, clock.now()) });
}

describe('mock admin accounts', () => {
  it('seeds extra enrolled admins with their own replay state, and admins who must enrol', async () => {
    const { api, clock } = setup({
      admin: {
        ...adminCreds,
        totpSecret: SECRET,
        mfaEnrolled: true,
        extraEmails: ['second@mock.test'],
        enrolEmails: ['new@mock.test'],
      },
    });
    const code = totp(SECRET, clock.now());
    const first = await api.adminAuth.login(adminCreds);
    const second = await api.adminAuth.login({ ...adminCreds, email: 'second@mock.test' });
    await api.adminAuth.mfaVerify({ mfaToken: first.mfaToken, code });
    // The same code still works once for another account.
    await expect(
      api.adminAuth.mfaVerify({ mfaToken: second.mfaToken, code }),
    ).resolves.toMatchObject({
      admin: { email: 'second@mock.test' },
    });
    const fresh = await api.adminAuth.login({ ...adminCreds, email: 'new@mock.test' });
    expect(fresh.enrolmentRequired).toBe(true);
  });
});

describe('fixed mock MFA code (development review only)', () => {
  it('accepts the fixed code every time, for login and re-auth, and still accepts real codes', async () => {
    const { api, clock } = setup({
      admin: { ...adminCreds, totpSecret: SECRET, mfaEnrolled: true, fixedCode: '123456' },
    });
    for (let i = 0; i < 2; i++) {
      const { mfaToken } = await api.adminAuth.login(adminCreds);
      const session = await api.adminAuth.mfaVerify({ mfaToken, code: '123456' });
      await expect(
        api.adminAuth.reauth(session.accessToken, { code: '123456' }),
      ).resolves.toHaveProperty('reauthUntil');
    }
    const { mfaToken } = await api.adminAuth.login(adminCreds);
    await expect(
      api.adminAuth.mfaVerify({ mfaToken, code: totp(SECRET, clock.now()) }),
    ).resolves.toHaveProperty('admin');
  });

  it('is refused when not configured', async () => {
    const { api } = setup({ admin: { ...adminCreds, totpSecret: SECRET, mfaEnrolled: true } });
    const { mfaToken } = await api.adminAuth.login(adminCreds);
    await expect(api.adminAuth.mfaVerify({ mfaToken, code: '123456' })).rejects.toMatchObject({
      status: 401,
    });
  });
});

describe('mock seed', () => {
  it('holds the current catalog, published, in valid admin shapes', async () => {
    const { api, clock } = setup();
    const { accessToken } = await adminSession(api, clock);
    const destinations = await api.admin.destinations.list(accessToken, { pageSize: 100 });
    const packages = await api.admin.packages.list(accessToken, { pageSize: 100 });
    const guides = await api.admin.guides.list(accessToken, { pageSize: 100 });
    const routes = await api.admin.routes.list(accessToken, { pageSize: 100 });
    expect([destinations.total, packages.total, guides.total, routes.total]).toEqual([6, 12, 6, 6]);
    for (const d of destinations.items) adminDestinationSchema.parse(d);
    for (const p of packages.items) adminPackageSchema.parse(p);
    for (const g of guides.items) adminGuideSchema.parse(g);
    for (const r of routes.items) adminRouteSchema.parse(r);
    expect(destinations.items.every((d) => d.status === 'published')).toBe(true);
    expect(destinations.items.find((d) => d.slug === 'everest-base-camp')?.fromPrice).toEqual({
      amount: 145_000,
      currency: 'USD',
    });
  });

  it('uses stable ids derived from the seed keys', () => {
    expect(seedId('dst-ebc')).toBe(seedId('dst-ebc'));
    expect(seedId('dst-ebc')).not.toBe(seedId('dst-abc'));
    expect(seedId('dst-ebc')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});

describe('mock public reads', () => {
  it('lists, filters, sorts and pages destinations', async () => {
    const { api } = setup();
    const all = await api.public.listDestinations({});
    expect(all.total).toBe(6);
    expect(all.items[0]?.slug).toBe('everest-base-camp');
    expect(
      (await api.public.listDestinations({ region: 'langtang' })).items.map((d) => d.slug),
    ).toEqual(['langtang-valley']);
    expect((await api.public.listDestinations({ q: 'langtang' })).total).toBeGreaterThanOrEqual(1);
    const byName = await api.public.listDestinations({ sort: 'name', page: 2, pageSize: 2 });
    expect(byName).toMatchObject({ page: 2, pageSize: 2, total: 6, totalPages: 3 });
  });

  it('returns full details in the public shapes, or null', async () => {
    const { api } = setup();
    const d = await api.public.getDestination('everest-base-camp');
    publicDestinationDetailSchema.parse(d);
    expect(d?.packages.length).toBe(2);
    expect(d?.route.length).toBeGreaterThan(5);
    const p = await api.public.getPackage('ebc-classic-teahouse');
    publicPackageDetailSchema.parse(p);
    expect(p?.departures.length).toBe(6);
    expect(await api.public.getDestination('nowhere-at-all')).toBeNull();
    publicSiteSettingsSchema.parse(await api.public.siteSettings());
    expect((await api.public.homepage())[0]?.type).toBe('hero');
  });

  it('never shows drafts, and never shows a guide licence or contact', async () => {
    const { api, clock } = setup();
    const { accessToken } = await adminSession(api, clock);
    const regionId = seedId('reg-everest');
    await api.admin.destinations.create(accessToken, {
      slug: 'secret-valley',
      name: 'Secret valley',
      regionId,
      summary: 'A draft that must not appear on the public site.',
      difficulty: 'easy',
      typicalDays: { min: 3, max: 4 },
      maxAltitudeM: 3000,
      bestSeasons: ['spring'],
      startPoint: 'Lukla',
      endPoint: 'Lukla',
    });
    expect((await api.public.listDestinations({})).total).toBe(6);
    expect(await api.public.getDestination('secret-valley')).toBeNull();

    const g = (await api.admin.guides.list(accessToken, {})).items[0];
    if (!g) throw new Error('no guide');
    await api.admin.guides.update(accessToken, g.id, {
      ...g,
      licenceNumber: 'LIC-12345',
      contact: { phone: '+9779800000000' },
    });
    const guides = await api.public.listGuides({ pageSize: 50 });
    for (const pg of guides.items) publicGuideSchema.parse(pg);
    expect(JSON.stringify(guides)).not.toMatch(/LIC-12345|9800000000/);
    const detail = await api.public.getGuide(g.slug);
    expect(JSON.stringify(detail)).not.toMatch(/LIC-12345|9800000000/);
  });
});

describe('mock admin CRUD', () => {
  it('validates, refuses duplicates and stale versions', async () => {
    const { api, clock } = setup();
    const { accessToken } = await adminSession(api, clock);
    const bad = await caught(
      api.admin.destinations.create(accessToken, { slug: 'Bad Slug' } as never),
    );
    expect(bad.status).toBe(422);
    expect(bad.fields?.some((f) => f.path === 'slug')).toBe(true);

    const d = (await api.admin.destinations.list(accessToken, { q: 'langtang' })).items[0];
    if (!d) throw new Error('no destination');
    const dup = await caught(
      api.admin.destinations.create(accessToken, { ...d, slug: 'everest-base-camp' }),
    );
    expect(dup).toMatchObject({ status: 409, code: 'slug_taken' });

    await api.admin.destinations.update(accessToken, d.id, { ...d, name: 'Langtang renamed' });
    const stale = await caught(
      api.admin.destinations.update(accessToken, d.id, { ...d, name: 'Lost' }),
    );
    expect(stale).toMatchObject({ status: 409, code: 'version_conflict' });
    expect(stale.current).toMatchObject({ name: 'Langtang renamed' });
  });

  it('refuses to publish a package whose destination is a draft', async () => {
    const { api, clock } = setup();
    const { accessToken } = await adminSession(api, clock);
    const d = (await api.admin.destinations.list(accessToken, { q: 'mustang' })).items[0];
    const p = (await api.admin.packages.list(accessToken, { filters: { destinationId: d?.id } }))
      .items[0];
    if (!d || !p) throw new Error('seed missing');
    await api.admin.destinations.transition(accessToken, d.id, 'unpublish', d.version);
    const draft = await api.admin.packages.transition(accessToken, p.id, 'unpublish', p.version);
    const e = await caught(
      api.admin.packages.transition(accessToken, p.id, 'publish', draft.version),
    );
    expect(e).toMatchObject({ status: 422, code: 'unpublished_dependency' });
    expect((await api.public.listPackages({ destination: d.slug })).total).toBe(0);
  });

  it('refuses a status change based on an old version', async () => {
    const { api, clock } = setup();
    const { accessToken } = await adminSession(api, clock);
    const d = (await api.admin.destinations.list(accessToken, { q: 'mustang' })).items[0];
    if (!d) throw new Error('seed missing');
    const e = await caught(
      api.admin.destinations.transition(accessToken, d.id, 'unpublish', d.version - 1),
    );
    expect(e).toMatchObject({ status: 409, code: 'version_conflict' });
  });

  it('refuses to archive a destination that published packages use', async () => {
    const { api, clock } = setup();
    const { accessToken } = await adminSession(api, clock);
    const d = (await api.admin.destinations.list(accessToken, { q: 'mustang' })).items[0];
    if (!d) throw new Error('seed missing');
    const e = await caught(
      api.admin.destinations.transition(accessToken, d.id, 'archive', d.version),
    );
    expect(e).toMatchObject({ status: 409, code: 'in_use' });
  });

  it('refuses to archive a route that a published destination shows', async () => {
    const { api, clock } = setup();
    const { accessToken } = await adminSession(api, clock);
    const d = (await api.admin.destinations.list(accessToken, { q: 'mustang' })).items[0];
    if (!d?.referenceRouteId) throw new Error('seed missing');
    const r = await api.admin.routes.get(accessToken, d.referenceRouteId);
    const e = await caught(api.admin.routes.transition(accessToken, r.id, 'archive', r.version));
    expect(e).toMatchObject({ status: 409, code: 'in_use' });
  });

  it("refuses a destination's route that belongs to another destination", async () => {
    const { api, clock } = setup();
    const { accessToken } = await adminSession(api, clock);
    const [a, b] = (await api.admin.destinations.list(accessToken, { sort: 'name' })).items;
    if (!a || !b?.referenceRouteId) throw new Error('seed missing');
    const stored = await api.admin.destinations.get(accessToken, a.id);
    const e = await caught(
      api.admin.destinations.update(accessToken, a.id, {
        ...destinationInputSchema.parse(stored),
        referenceRouteId: b.referenceRouteId,
        version: stored.version,
      }),
    );
    expect(e).toMatchObject({ status: 422, code: 'validation' });
    expect((e as { fields?: unknown }).fields).toEqual([
      expect.objectContaining({ path: 'referenceRouteId', code: 'mismatch' }),
    ]);
  });
});

describe('mock departures', () => {
  async function seededPackage() {
    const { api, clock } = setup();
    const { accessToken } = await adminSession(api, clock);
    const p = (await api.admin.packages.list(accessToken, { q: 'langtang' })).items[0];
    if (!p) throw new Error('seed missing');
    return { api, token: accessToken, p };
  }

  it('adds a date, refuses a past or repeated one, and shows a closed date as sold out', async () => {
    const { api, token, p } = await seededPackage();
    const past = await caught(
      api.admin.departures.create(token, p.id, { startDate: '2026-12-22', seatsTotal: 8 }),
    );
    expect(past.fields).toEqual([expect.objectContaining({ path: 'startDate', code: 'past' })]);

    const d = await api.admin.departures.create(token, p.id, {
      startDate: '2027-09-01',
      seatsTotal: 8,
    });
    expect(d).toMatchObject({ status: 'open', seatsLeft: 8, version: 1 });
    const again = await caught(
      api.admin.departures.create(token, p.id, { startDate: '2027-09-01', seatsTotal: 4 }),
    );
    expect(again.fields).toEqual([expect.objectContaining({ code: 'taken' })]);

    await api.admin.departures.update(token, d.id, { ...d, status: 'closed', version: d.version });
    const shown = (await api.public.getPackage(p.slug))?.departures.find((x) => x.id === d.id);
    expect(shown?.status).toBe('sold_out');
  });

  it('protects dates people booked: no delete, no fewer seats, no other day', async () => {
    const { api, token, p } = await seededPackage();
    const booked = (await api.admin.departures.list(token, p.id)).find((d) => d.seatsBooked > 0);
    if (!booked) throw new Error('seed has no booked date');
    expect(await caught(api.admin.departures.remove(token, booked.id))).toMatchObject({
      status: 409,
      code: 'in_use',
    });
    const fewer = await caught(
      api.admin.departures.update(token, booked.id, {
        ...booked,
        seatsTotal: booked.seatsBooked - 1 || 0,
      }),
    );
    expect(fewer.status).toBe(422);
    const moved = await caught(
      api.admin.departures.update(token, booked.id, { ...booked, startDate: '2028-01-05' }),
    );
    expect(moved.fields).toEqual([expect.objectContaining({ code: 'has_bookings' })]);
  });

  it('keeps a cancelled date cancelled, refuses stale versions, deletes unbooked dates', async () => {
    const { api, token, p } = await seededPackage();
    const d = await api.admin.departures.create(token, p.id, {
      startDate: '2027-10-01',
      seatsTotal: 6,
    });
    const bigger = await api.admin.departures.update(token, d.id, { ...d, seatsTotal: 7 });
    const stale = await caught(api.admin.departures.update(token, d.id, { ...d, seatsTotal: 5 }));
    expect(stale).toMatchObject({ status: 409, code: 'version_conflict' });
    const cancelled = await api.admin.departures.update(token, d.id, {
      ...bigger,
      status: 'cancelled',
    });
    const reopen = await caught(
      api.admin.departures.update(token, d.id, { ...cancelled, status: 'open' }),
    );
    expect(reopen).toMatchObject({ status: 409, code: 'invalid_state' });
    await api.admin.departures.remove(token, d.id);
    expect((await api.admin.departures.list(token, p.id)).some((x) => x.id === d.id)).toBe(false);
  });
});

describe('mock visitor auth', () => {
  it('logs in with the env credentials and reads the visitor', async () => {
    const { api } = setup();
    const s = await api.auth.login(visitorCreds);
    expect(s.accessToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(s.refreshToken).not.toBe(s.accessToken);
    expect((await api.auth.me(s.accessToken)).email).toBe(visitorCreds.email);
  });

  it('gives one generic error for a wrong password or an unknown email', async () => {
    const { api } = setup();
    const a = await caught(api.auth.login({ ...visitorCreds, password: 'wrong password' }));
    const b = await caught(api.auth.login({ email: 'nobody@mock.test', password: 'whatever' }));
    expect(a).toMatchObject({ status: 401, code: 'invalid_credentials' });
    expect(b).toMatchObject({ status: 401, code: 'invalid_credentials' });
    expect(a.message).toBe(b.message);
  });

  it('asks for a CAPTCHA after 3 failures and rate limits after 5, per email', async () => {
    const { api, clock } = setup();
    const wrong = { ...visitorCreds, password: 'wrong password' };
    const errors = [];
    for (let i = 0; i < 6; i++) errors.push(await caught(api.auth.login(wrong)));
    expect(errors[1]?.captchaRequired).toBeFalsy();
    expect(errors[2]?.captchaRequired).toBe(true);
    expect(errors[5]).toMatchObject({ status: 429, code: 'rate_limited' });
    expect(errors[5]?.retryAfter).toBeGreaterThan(0);
    // Even the right password waits.
    expect((await caught(api.auth.login(visitorCreds))).status).toBe(429);
    clock.advance(16 * 60_000);
    await expect(api.auth.login(visitorCreds)).resolves.toBeTruthy();
  });

  it('expires access tokens, rotates refresh tokens and detects reuse', async () => {
    const { api, clock } = setup();
    const s = await api.auth.login(visitorCreds);
    clock.advance(16 * 60_000);
    expect((await caught(api.auth.me(s.accessToken))).status).toBe(401);
    const next = await api.auth.refresh(s.refreshToken);
    expect((await api.auth.me(next.accessToken)).email).toBe(visitorCreds.email);
    clock.advance(60_000);
    // The old refresh token again, after the grace window: the whole session ends.
    expect((await caught(api.auth.refresh(s.refreshToken))).status).toBe(401);
    expect((await caught(api.auth.me(next.accessToken))).status).toBe(401);
  });

  it('logs out by revoking the session', async () => {
    const { api } = setup();
    const s = await api.auth.login(visitorCreds);
    await api.auth.logout(s.refreshToken);
    expect((await caught(api.auth.me(s.accessToken))).status).toBe(401);
    expect((await caught(api.auth.refresh(s.refreshToken))).status).toBe(401);
  });

  it('answers signup and forgot-password the same way for known and unknown emails', async () => {
    const { api } = setup();
    await expect(api.auth.forgotPassword({ email: visitorCreds.email })).resolves.toBeUndefined();
    await expect(api.auth.forgotPassword({ email: 'nobody@mock.test' })).resolves.toBeUndefined();
    const signup = {
      fullName: 'Asha Gurung',
      phone: '+9779812345678',
      country: 'NP',
      password: 'a long new password',
      acceptTerms: true as const,
      termsVersion: '2026-12',
    };
    await expect(
      api.auth.signup({ ...signup, email: visitorCreds.email }),
    ).resolves.toBeUndefined();
    await expect(api.auth.signup({ ...signup, email: 'new@mock.test' })).resolves.toBeUndefined();
  });
});

describe('mock admin auth', () => {
  it('gives only an MFA challenge for the password step', async () => {
    const { api } = setup();
    const c = await api.adminAuth.login(adminCreds);
    expect(c).toMatchObject({ enrolmentRequired: false });
    expect(c).not.toHaveProperty('accessToken');
    // The MFA token is not an access token.
    expect((await caught(api.adminAuth.me(c.mfaToken))).status).toBe(401);
  });

  it('opens a session with the right code, refuses a wrong or replayed one', async () => {
    const { api, clock } = setup();
    const c1 = await api.adminAuth.login(adminCreds);
    expect(
      (await caught(api.adminAuth.mfaVerify({ mfaToken: c1.mfaToken, code: '000000' }))).code,
    ).toBe('invalid_mfa_code');
    const code = totp(SECRET, clock.now());
    const s = await api.adminAuth.mfaVerify({ mfaToken: c1.mfaToken, code });
    expect((await api.adminAuth.me(s.accessToken)).role).toBe('superadmin');
    // The challenge is single use.
    expect((await caught(api.adminAuth.mfaVerify({ mfaToken: c1.mfaToken, code }))).status).toBe(
      401,
    );
    // The same code in a new login is a replay.
    const c2 = await api.adminAuth.login(adminCreds);
    expect((await caught(api.adminAuth.mfaVerify({ mfaToken: c2.mfaToken, code }))).status).toBe(
      401,
    );
  });

  it('does not accept a visitor token for admin calls (403)', async () => {
    const { api } = setup();
    const v = await api.auth.login(visitorCreds);
    expect((await caught(api.adminAuth.me(v.accessToken))).status).toBe(403);
    expect((await caught(api.admin.destinations.list(v.accessToken, {}))).status).toBe(403);
    expect((await caught(api.admin.destinations.list('not-a-token', {}))).status).toBe(401);
  });

  it('ends admin sessions after 15 idle minutes and after 8 hours', async () => {
    const { api, clock } = setup();
    let s = await adminSession(api, clock);
    clock.advance(16 * 60_000);
    expect((await caught(api.adminAuth.refresh(s.refreshToken))).code).toBe('session_expired');

    clock.advance(60_000);
    s = await adminSession(api, clock);
    for (let i = 0; i < 130; i++) {
      clock.advance(4 * 60_000);
      const pair = await api.adminAuth.refresh(s.refreshToken).catch((e: unknown) => e);
      if (pair instanceof BackendError) {
        expect(pair.code).toBe('session_expired');
        expect(i * 4).toBeGreaterThanOrEqual(8 * 60 - 8);
        return;
      }
      s = { ...s, ...(pair as typeof s) };
    }
    throw new Error('session never hit its absolute limit');
  });

  it('enrols MFA on first login and gives ten recovery codes once', async () => {
    const { api, clock } = setup({
      admin: { ...adminCreds, totpSecret: SECRET, mfaEnrolled: false },
    });
    const c = await api.adminAuth.login(adminCreds);
    expect(c.enrolmentRequired).toBe(true);
    expect(
      (await caught(api.adminAuth.mfaVerify({ mfaToken: c.mfaToken, code: '123456' }))).status,
    ).toBe(403);
    const enrol = await api.adminAuth.mfaEnrolStart(c.mfaToken);
    expect(enrol.otpauthUri).toMatch(/^otpauth:\/\/totp\/himalayanstoriestrek:/);
    const result = await api.adminAuth.mfaEnrolConfirm({
      mfaToken: c.mfaToken,
      code: totp(enrol.secret, clock.now()),
    });
    expect(result.recoveryCodes).toHaveLength(10);

    clock.advance(60_000);
    const c2 = await api.adminAuth.login(adminCreds);
    expect(c2.enrolmentRequired).toBe(false);
    const recovery = result.recoveryCodes[0] ?? '';
    await expect(
      api.adminAuth.mfaVerify({ mfaToken: c2.mfaToken, recoveryCode: recovery }),
    ).resolves.toBeTruthy();
    const c3 = await api.adminAuth.login(adminCreds);
    expect(
      (await caught(api.adminAuth.mfaVerify({ mfaToken: c3.mfaToken, recoveryCode: recovery })))
        .status,
    ).toBe(401);
  });

  it('rate limits the admin password step', async () => {
    const { api } = setup();
    for (let i = 0; i < 5; i++)
      await caught(api.adminAuth.login({ ...adminCreds, password: 'nope' }));
    expect((await caught(api.adminAuth.login(adminCreds))).status).toBe(429);
  });

  it('has no admin login at all when no admin is configured', async () => {
    const { api } = setup({ admin: undefined });
    expect((await caught(api.adminAuth.login(adminCreds))).status).toBe(401);
  });
});

describe('mock faults', () => {
  it('fails the named calls with the given status', async () => {
    const { api } = setup({ faults: 'public.listDestinations=500, auth.login=429' });
    expect((await caught(api.public.listDestinations({}))).status).toBe(500);
    const e = await caught(api.auth.login(visitorCreds));
    expect(e).toMatchObject({ status: 429, code: 'rate_limited' });
    await expect(api.public.regions()).resolves.toHaveLength(5);
  });
});

describe('mock media', () => {
  const png = Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 3,
    0x20, 0, 0, 2, 0x58,
  ]);

  it('stores an uploaded image, serves its bytes, and lists where it is used', async () => {
    const { api, clock } = setup();
    const { accessToken } = await adminSession(api, clock);
    const m = await api.admin.media.upload(accessToken, {
      file: new Blob([png], { type: 'image/png' }),
      filename: 'my photo.png',
      defaultAlt: 'A test photo',
    });
    expect(m).toMatchObject({
      mimeType: 'image/png',
      width: 800,
      height: 600,
      filename: 'my-photo.png',
      usedBy: [],
    });
    expect(api.mockFiles?.get(m.id)?.data).toEqual(png);
    expect(
      (await api.admin.media.list(accessToken, { unused: true })).items.map((x) => x.id),
    ).toContain(m.id);

    const d = (await api.admin.destinations.list(accessToken, { q: 'mustang' })).items[0];
    if (!d) throw new Error('seed missing');
    await api.admin.destinations.update(accessToken, d.id, {
      ...d,
      coverImage: { mediaId: m.id, alt: 'A test photo' },
    });
    expect((await api.admin.media.get(accessToken, m.id)).usedBy).toEqual([
      { type: 'destination', id: d.id, title: d.name },
    ]);
  });

  it('edits alt text and credit with a version, and deletes only unused images', async () => {
    const { api, clock } = setup();
    const { accessToken: t } = await adminSession(api, clock);
    const m = await api.admin.media.upload(t, {
      file: new Blob([png], { type: 'image/png' }),
      filename: 'ridge.png',
    });
    const edited = await api.admin.media.update(t, m.id, {
      version: m.version,
      defaultAlt: 'Prayer flags on a ridge',
      credit: { author: 'A. Rai', license: 'CC BY 4.0', sourceUrl: 'https://example.com/p' },
    });
    expect(edited).toMatchObject({ defaultAlt: 'Prayer flags on a ridge', version: 2 });
    expect(
      await caught(api.admin.media.update(t, m.id, { version: 1, defaultAlt: 'x' })),
    ).toMatchObject({
      status: 409,
      code: 'version_conflict',
    });
    expect(
      await caught(
        api.admin.media.update(t, m.id, {
          version: 2,
          credit: { author: 'A', license: 'L', sourceUrl: 'javascript:alert(1)' },
        }),
      ),
    ).toMatchObject({ status: 422 });

    const d = (await api.admin.destinations.list(t, { q: 'mustang' })).items[0];
    if (!d) throw new Error('seed missing');
    const used = await api.admin.destinations.update(t, d.id, {
      ...d,
      coverImage: { mediaId: m.id, alt: 'Prayer flags on a ridge' },
    });
    expect(await caught(api.admin.media.remove(t, m.id))).toMatchObject({
      status: 409,
      code: 'in_use',
    });
    await api.admin.destinations.update(t, d.id, { ...used, coverImage: null });
    await api.admin.media.remove(t, m.id);
    expect(await caught(api.admin.media.get(t, m.id))).toMatchObject({ status: 404 });
    expect(api.mockFiles?.get(m.id)).toBeNull();
  });

  it('refuses SVG and files over 10 MB', async () => {
    const { api, clock } = setup();
    const { accessToken } = await adminSession(api, clock);
    const svg = await caught(
      api.admin.media.upload(accessToken, {
        file: new Blob(['<svg></svg>'], { type: 'image/jpeg' }),
        filename: 'x.jpg',
      }),
    );
    expect(svg).toMatchObject({ status: 422, code: 'validation' });
    const big = new Uint8Array(10 * 1024 * 1024 + 1);
    big.set(png);
    const large = await caught(
      api.admin.media.upload(accessToken, {
        file: new Blob([big], { type: 'image/png' }),
        filename: 'big.png',
      }),
    );
    expect(large).toMatchObject({ status: 413, code: 'payload_too_large' });
  });

  it('needs an admin session', async () => {
    const { api } = setup();
    expect(await caught(api.admin.media.list('nope', {}))).toMatchObject({ status: 401 });
  });
});

describe('mock admin list sorting', () => {
  it("lists newest first for '-updatedAt', as the contract says", async () => {
    const { api, clock } = setup();
    const { accessToken } = await adminSession(api, clock);
    const d = (await api.admin.destinations.list(accessToken, { q: 'langtang' })).items[0];
    if (!d) throw new Error('seed missing');
    clock.advance(60_000);
    await api.admin.destinations.update(accessToken, d.id, {
      ...d,
      summary: `${d.summary} Updated.`,
    });
    const newest = await api.admin.destinations.list(accessToken, { sort: '-updatedAt' });
    expect(newest.items[0]?.id).toBe(d.id);
    const oldest = await api.admin.destinations.list(accessToken, { sort: 'updatedAt' });
    expect(oldest.items.at(-1)?.id).toBe(d.id);
  });
});

describe('mock FAQs', () => {
  const answer = 'Yes. Teahouses on this route take bookings a day ahead in spring.';
  it('saves an order with every version, and refuses it whole when one is stale', async () => {
    const { api, clock } = setup();
    const { accessToken: t } = await adminSession(api, clock);
    const general = { type: 'general' as const };
    const a = await api.admin.faqs.create(t, {
      question: 'Can I book teahouses?',
      answer,
      scope: general,
      category: 'trekking',
    });
    const b = await api.admin.faqs.create(t, {
      question: 'Do I need a permit?',
      answer,
      scope: general,
      category: 'trekking',
    });

    await api.admin.faqs.order(t, {
      items: [
        { id: b.id, version: b.version },
        { id: a.id, version: a.version },
      ],
    });
    const [nb, na] = await Promise.all([api.admin.faqs.get(t, b.id), api.admin.faqs.get(t, a.id)]);
    expect([nb.position, na.position]).toEqual([0, 1]);
    expect(nb.version).toBe(b.version + 1);

    // `a` still carries the version from before the first order.
    expect(
      await caught(
        api.admin.faqs.order(t, {
          items: [
            { id: a.id, version: a.version },
            { id: b.id, version: nb.version },
          ],
        }),
      ),
    ).toMatchObject({ status: 409, code: 'version_conflict' });
    expect((await api.admin.faqs.get(t, b.id)).position).toBe(0);

    expect(
      await caught(
        api.admin.faqs.order(t, {
          items: [
            { id: a.id, version: na.version },
            { id: a.id, version: na.version },
          ],
        }),
      ),
    ).toMatchObject({ status: 422 });
  });
});

describe('mock testimonials', () => {
  it('publishes only with consent, and never lets a published one lose it', async () => {
    const { api, clock } = setup();
    const { accessToken: t } = await adminSession(api, clock);
    const input = {
      authorName: 'Anna K.',
      authorCountry: 'DE',
      quote: 'Our guide made every long day feel easy. We would go again tomorrow.',
      tripMonth: '2026-10',
    };
    const draft = await api.admin.testimonials.create(t, input);
    expect(
      await caught(api.admin.testimonials.transition(t, draft.id, 'publish', draft.version)),
    ).toMatchObject({
      status: 422,
      code: 'unpublished_dependency',
    });

    const consented = await api.admin.testimonials.update(t, draft.id, {
      ...input,
      version: draft.version,
      consent: { givenAt: '2026-11-02', method: 'email' },
    });
    const live = await api.admin.testimonials.transition(t, draft.id, 'publish', consented.version);
    expect(live.status).toBe('published');
    expect(
      await caught(
        api.admin.testimonials.update(t, draft.id, {
          ...input,
          version: live.version,
          consent: null,
        }),
      ),
    ).toMatchObject({ status: 422 });
  });
});

describe('mock homepage', () => {
  it('saves a section with its version, and refuses a stale order whole', async () => {
    const { api, clock } = setup();
    const { accessToken: t } = await adminSession(api, clock);
    const sections = await api.admin.homepage.get(t);
    const regions = sections.find((s) => s.type === 'regions');
    if (!regions || regions.type !== 'regions') throw new Error('no regions section');
    const saved = await api.admin.homepage.updateSection(t, 'regions', {
      version: regions.version,
      data: { title: 'Where to walk', lead: '' },
    });
    expect(saved.version).toBe(regions.version + 1);
    expect(
      await caught(
        api.admin.homepage.updateSection(t, 'regions', {
          version: regions.version,
          data: saved.data,
        }),
      ),
    ).toMatchObject({ status: 409, code: 'version_conflict' });

    // The order sent with the versions seen before the save above: refused, nothing moves.
    const order = sections.map((s) => ({ type: s.type, visible: s.visible, version: s.version }));
    expect(await caught(api.admin.homepage.order(t, { sections: order }))).toMatchObject({
      status: 409,
    });
    const fresh = await api.admin.homepage.get(t);
    const hidden = fresh.map((s) => ({
      type: s.type,
      visible: s.type === 'regions' ? false : s.visible,
      version: s.version,
    }));
    await api.admin.homepage.order(t, { sections: hidden });
    expect((await api.public.homepage()).some((s) => s.type === 'regions')).toBe(false);
  });
});
