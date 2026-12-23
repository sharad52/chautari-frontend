import { describe, expect, it } from 'vitest';
import { auditLogSchema, sessionInfoSchema } from '@/lib/schemas';
import { BackendError } from '../errors';
import type { BackendApi, CallContext } from '../types';
import { createMockApi } from '.';
import { diff, ipPrefix, redact } from './audit';
import { base32Decode, totp } from './totp';

const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const adminCreds = { email: 'owner@mock.test', password: 'owner password 12' };
const ctx: CallContext = {
  clientIp: '203.0.113.77',
  userAgent: 'Mozilla/5.0 (Windows NT 10.0) Firefox/140.0',
  requestId: 'req-12345678',
};

function setup() {
  let now = Date.parse('2026-12-22T10:00:00Z');
  const clock = {
    now: () => new Date(now),
    /** Moves to the next TOTP step, so a new code is not a replay. */
    step: (ms = 30_000) => {
      now += ms;
    },
  };
  const api: BackendApi = createMockApi({
    env: { admin: { ...adminCreds, totpSecret: SECRET, mfaEnrolled: true }, faults: '' },
    now: clock.now,
    today: () => '2026-12-22',
  });
  return { api, clock };
}

async function signIn(api: BackendApi, clock: ReturnType<typeof setup>['clock'], c = ctx) {
  clock.step();
  const challenge = await api.adminAuth.login(adminCreds, c);
  return api.adminAuth.mfaVerify(
    { mfaToken: challenge.mfaToken, code: totp(SECRET, clock.now()) },
    c,
  );
}

const caught = async (p: Promise<unknown>) => {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  if (!(e instanceof BackendError)) throw new Error(`expected BackendError, got ${String(e)}`);
  return e;
};

describe('audit helpers', () => {
  it('keeps only the network part of an address', () => {
    expect(ipPrefix('203.0.113.77')).toBe('203.0.113.0/24');
    expect(ipPrefix('2001:db8:abcd:12::1')).toBe('2001:db8:abcd::/48');
    expect(ipPrefix('2001:db8::1')).toBe('2001:db8:0::/48');
    expect(ipPrefix(undefined)).toBeNull();
    expect(ipPrefix('not an ip')).toBeNull();
  });

  it('hides secrets and personal data but keeps the field name', () => {
    expect(
      redact([
        { path: 'newPassword', from: 'a', to: 'b' },
        { path: 'contactEmail', from: 'a@x.test', to: 'b@x.test' },
        { path: 'title', from: 'Old', to: 'New' },
      ]),
    ).toEqual([
      { path: 'newPassword', redacted: true },
      { path: 'contactEmail', redacted: true },
      { path: 'title', from: 'Old', to: 'New' },
    ]);
  });

  it('lists only the fields that changed, without bookkeeping fields', () => {
    expect(
      diff({ name: 'A', version: 1, tags: ['x'] }, { name: 'B', version: 2, tags: ['x'] }),
    ).toEqual([{ path: 'name', from: 'A', to: 'B' }]);
  });
});

describe('mock audit log', () => {
  it('records failed and successful logins with the admin name, IP prefix and browser', async () => {
    const { api, clock } = setup();
    await caught(api.adminAuth.login({ ...adminCreds, password: 'wrong password 1' }, ctx));
    await caught(api.adminAuth.login({ email: 'nobody@mock.test', password: 'x' }, ctx));
    const { accessToken } = await signIn(api, clock);
    const page = await api.audit.list(accessToken, {});
    const entries = page.items.map((e) => auditLogSchema.parse(e));
    // Newest first.
    expect(entries.map((e) => [e.action, e.outcome, e.actor.label])).toEqual([
      ['admin.mfa', 'success', 'Site owner'],
      ['admin.login', 'success', 'Site owner'],
      ['admin.login', 'failure', 'Unknown account'],
      ['admin.login', 'failure', 'Site owner'],
    ]);
    const first = entries[0];
    expect(first?.ipPrefix).toBe('203.0.113.0/24');
    expect(first?.userAgent).toContain('Firefox');
    expect(first?.requestId).toBe('req-12345678');
    // Nothing anywhere holds the full address or an email.
    expect(JSON.stringify(entries)).not.toMatch(
      /203\.0\.113\.77|nobody@mock\.test|owner@mock\.test/,
    );
  });

  it('records content changes with what changed, and filters', async () => {
    const { api, clock } = setup();
    const { accessToken } = await signIn(api, clock);
    const [dest] = (await api.admin.destinations.list(accessToken, { status: 'published' })).items;
    if (!dest) throw new Error('seed has a published destination');
    await api.admin.destinations.transition(accessToken, dest.id, 'unpublish', dest.version);

    const unpublished = await api.audit.list(accessToken, { entityType: 'destination' });
    expect(unpublished.items).toHaveLength(1);
    const entry = unpublished.items[0];
    expect(entry).toMatchObject({
      action: 'destination.unpublish',
      entityId: dest.id,
      actor: { type: 'admin', label: 'Site owner' },
    });
    expect(await api.audit.get(accessToken, entry?.id ?? '')).toEqual(entry);

    expect((await api.audit.list(accessToken, { outcome: 'failure' })).total).toBe(0);
    expect((await api.audit.list(accessToken, { actorType: 'visitor' })).total).toBe(0);
    expect((await api.audit.list(accessToken, { action: 'admin.' })).total).toBe(2);
    expect((await api.audit.list(accessToken, { q: 'unpublish' })).total).toBe(1);
    expect((await api.audit.list(accessToken, { from: '2027-01-01T00:00:00Z' })).total).toBe(0);
  });

  it('is read only for admins, and 404 for an unknown entry', async () => {
    const { api, clock } = setup();
    await expect(api.audit.list('not-a-token', {})).rejects.toMatchObject({ status: 401 });
    const { accessToken } = await signIn(api, clock);
    expect(await caught(api.audit.get(accessToken, crypto.randomUUID()))).toMatchObject({
      status: 404,
    });
    expect(Object.keys(api.audit).sort()).toEqual(['get', 'list']);
  });
});

describe('mock My security', () => {
  it('changes the password: wrong or reused refused, other sessions signed out, this one kept', async () => {
    const { api, clock } = setup();
    const here = await signIn(api, clock);
    const there = await signIn(api, clock, { ...ctx, userAgent: 'Safari phone' });

    const wrong = await caught(
      api.adminAuth.changePassword(here.accessToken, {
        currentPassword: 'not my password',
        newPassword: 'a brand new password',
      }),
    );
    expect(wrong).toMatchObject({
      status: 422,
      fields: [{ path: 'currentPassword', code: 'incorrect' }],
    });
    const reused = await caught(
      api.adminAuth.changePassword(here.accessToken, {
        currentPassword: adminCreds.password,
        newPassword: adminCreds.password,
      }),
    );
    expect(reused).toMatchObject({
      status: 422,
      fields: [{ path: 'newPassword', code: 'reused' }],
    });

    await api.adminAuth.changePassword(
      here.accessToken,
      { currentPassword: adminCreds.password, newPassword: 'a brand new password' },
      ctx,
    );
    await expect(api.adminAuth.me(here.accessToken)).resolves.toMatchObject({ name: 'Site owner' });
    await expect(api.adminAuth.me(there.accessToken)).rejects.toMatchObject({ status: 401 });
    await expect(api.adminAuth.login(adminCreds)).rejects.toMatchObject({ status: 401 });
    await expect(
      api.adminAuth.login({ ...adminCreds, password: 'a brand new password' }),
    ).resolves.toMatchObject({ enrolmentRequired: false });

    const log = await api.audit.list(here.accessToken, { action: 'admin.password' });
    expect(log.items.map((e) => e.outcome)).toEqual(['success', 'failure']);
    expect(JSON.stringify(log.items)).not.toContain('brand new');
  });

  it('limits wrong current passwords', async () => {
    const { api, clock } = setup();
    const { accessToken } = await signIn(api, clock);
    for (let i = 0; i < 5; i++) {
      await caught(
        api.adminAuth.changePassword(accessToken, {
          currentPassword: `wrong ${i}`,
          newPassword: 'a brand new password',
        }),
      );
    }
    expect(
      await caught(
        api.adminAuth.changePassword(accessToken, {
          currentPassword: adminCreds.password,
          newPassword: 'a brand new password',
        }),
      ),
    ).toMatchObject({ status: 429 });
  });

  it('makes new recovery codes only after a re-auth, and the old ones stop working', async () => {
    const { api, clock } = setup();
    const { accessToken } = await signIn(api, clock);
    expect(await caught(api.adminAuth.newRecoveryCodes(accessToken))).toMatchObject({
      status: 403,
      code: 'reauth_required',
    });
    await api.adminAuth.reauth(accessToken, { password: adminCreds.password });
    const first = await api.adminAuth.newRecoveryCodes(accessToken);
    expect(first.recoveryCodes).toHaveLength(10);
    expect(await api.adminAuth.me(accessToken)).toMatchObject({ recoveryCodesLeft: 10 });
    const second = await api.adminAuth.newRecoveryCodes(accessToken);

    const old = await api.adminAuth.login(adminCreds);
    await expect(
      api.adminAuth.mfaVerify({ mfaToken: old.mfaToken, recoveryCode: first.recoveryCodes[0] }),
    ).rejects.toMatchObject({ code: 'invalid_mfa_code' });
    const fresh = await api.adminAuth.login(adminCreds);
    await api.adminAuth.mfaVerify({
      mfaToken: fresh.mfaToken,
      recoveryCode: second.recoveryCodes[0],
    });
    expect(await api.adminAuth.me(accessToken)).toMatchObject({ recoveryCodesLeft: 9 });
  });

  it('lists sessions with device and IP prefix, and signs out one or all others', async () => {
    const { api, clock } = setup();
    const here = await signIn(api, clock);
    const phone = await signIn(api, clock, { ...ctx, userAgent: 'Safari phone' });
    const third = await signIn(api, clock, { ...ctx, clientIp: '198.51.100.9' });

    const list = (await api.adminAuth.listSessions(here.accessToken)).map((s) =>
      sessionInfoSchema.parse(s),
    );
    expect(list).toHaveLength(3);
    expect(list.filter((s) => s.current)).toHaveLength(1);
    expect(list.map((s) => s.ipPrefix).sort()).toEqual([
      '198.51.100.0/24',
      '203.0.113.0/24',
      '203.0.113.0/24',
    ]);
    const current = list.find((s) => s.current);
    const phoneRow = list.find((s) => s.userAgent === 'Safari phone');

    expect(
      await caught(api.adminAuth.revokeSession(here.accessToken, current?.id ?? '')),
    ).toMatchObject({ status: 409 });
    expect(
      await caught(api.adminAuth.revokeSession(here.accessToken, crypto.randomUUID())),
    ).toMatchObject({ status: 404 });

    await api.adminAuth.revokeSession(here.accessToken, phoneRow?.id ?? '');
    await expect(api.adminAuth.me(phone.accessToken)).rejects.toMatchObject({ status: 401 });
    await expect(api.adminAuth.me(third.accessToken)).resolves.toBeTruthy();

    await api.adminAuth.revokeOtherSessions(here.accessToken);
    await expect(api.adminAuth.me(third.accessToken)).rejects.toMatchObject({ status: 401 });
    expect(await api.adminAuth.listSessions(here.accessToken)).toHaveLength(1);
  });

  it('moves to a new authenticator only after a re-auth with a code, and only once confirmed', async () => {
    const { api, clock } = setup();
    const { accessToken } = await signIn(api, clock);

    // A password re-auth is not enough to swap the second factor.
    await api.adminAuth.reauth(accessToken, { password: adminCreds.password });
    expect(await caught(api.adminAuth.mfaRotateStart(accessToken))).toMatchObject({
      status: 403,
      code: 'reauth_required',
    });
    clock.step();
    await api.adminAuth.reauth(accessToken, { code: totp(SECRET, clock.now()) });
    const { secret } = await api.adminAuth.mfaRotateStart(accessToken);
    expect(base32Decode(secret).length).toBe(20);

    // Until confirmed, the old app still works.
    clock.step();
    const mid = await api.adminAuth.login(adminCreds);
    await api.adminAuth.mfaVerify({ mfaToken: mid.mfaToken, code: totp(SECRET, clock.now()) });

    expect(
      await caught(api.adminAuth.mfaRotateConfirm(accessToken, { code: '000000' })),
    ).toMatchObject({ status: 422, fields: [{ path: 'code' }] });
    await api.adminAuth.mfaRotateConfirm(accessToken, { code: totp(secret, clock.now()) });

    clock.step();
    const after = await api.adminAuth.login(adminCreds);
    await expect(
      api.adminAuth.mfaVerify({ mfaToken: after.mfaToken, code: totp(SECRET, clock.now()) }),
    ).rejects.toMatchObject({ code: 'invalid_mfa_code' });
    await expect(
      api.adminAuth.mfaVerify({ mfaToken: after.mfaToken, code: totp(secret, clock.now()) }),
    ).resolves.toBeTruthy();
  });

  it('lets an unconfirmed move lapse after 10 minutes', async () => {
    const { api, clock } = setup();
    const session = await signIn(api, clock);
    clock.step();
    await api.adminAuth.reauth(session.accessToken, { code: totp(SECRET, clock.now()) });
    const { secret } = await api.adminAuth.mfaRotateStart(session.accessToken);
    // Keep the session alive (the browser refreshes it) while the move lapses.
    clock.step(4 * 60_000);
    const next = await api.adminAuth.refresh(session.refreshToken);
    clock.step(4 * 60_000);
    const last = await api.adminAuth.refresh(next.refreshToken);
    clock.step(3 * 60_000);
    expect(
      await caught(
        api.adminAuth.mfaRotateConfirm(last.accessToken, { code: totp(secret, clock.now()) }),
      ),
    ).toMatchObject({ status: 409, code: 'invalid_state' });
  });
});
