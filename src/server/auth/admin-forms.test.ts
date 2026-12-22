import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockApi } from '@/server/api/mock';
import { totp } from '@/server/api/mock/totp';
import type { BackendApi } from '@/server/api/types';
import { memoryJar, RedirectSignal, testEnv } from '@/server/session/test-helpers';

let jar = memoryJar();
let requestHeaders = new Headers();
let api: BackendApi;
// Starts at the real time: cookie lifetimes are counted from the real clock.
let now = Date.now();
const clock = () => new Date(now);

vi.mock('next/headers', () => ({
  cookies: async () => jar,
  headers: async () => requestHeaders,
}));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
}));
vi.mock('@/server/env', () => ({ serverEnv: () => testEnv }));
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return { getApi: () => api, isBackendError: errors.isBackendError };
});

const forms = await import('./admin-forms');

const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const owner = { email: 'owner@example.test', password: 'a long owner password' };
const visitor = { email: 'visitor@example.test', password: 'a long visitor password' };
const NEW_ADMIN = 'new@example.test';

function fd(values: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

async function redirectOf(p: Promise<unknown>): Promise<string> {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  if (!(e instanceof RedirectSignal))
    throw new Error(`expected a redirect, got ${JSON.stringify(e)}`);
  return e.url;
}

const code = (offset = 0) => totp(SECRET, new Date(now + offset * 30_000));
const nextStep = () => {
  now += 30_000;
};

async function signIn(email = owner.email): Promise<void> {
  await redirectOf(forms.login(fd({ email, password: owner.password })));
  await redirectOf(forms.verifyMfa(fd({ code: code() })));
}

beforeEach(() => {
  jar = memoryJar();
  requestHeaders = new Headers({
    origin: 'http://localhost:3000',
    'x-forwarded-for': '198.51.100.9',
  });
  now += 60_000; // a fresh TOTP step for every test
  api = createMockApi({
    env: {
      visitor,
      admin: { ...owner, totpSecret: SECRET, mfaEnrolled: true, enrolEmails: [NEW_ADMIN] },
      faults: '',
    },
    now: clock,
  });
});

describe('admin login, password step', () => {
  it('gives only the pending-MFA cookie and goes to the code step', async () => {
    expect(await redirectOf(forms.login(fd(owner)))).toBe('/admin/login/verify');
    expect(jar.all.get('hst_a_mfa')?.options).toMatchObject({ httpOnly: true, sameSite: 'strict' });
    expect(jar.get('hst_a_at')).toBeUndefined();
    expect(jar.get('hst_a_rt')).toBeUndefined();
  });

  it('keeps a returnTo inside /admin and drops any other', async () => {
    const url = await redirectOf(forms.login(fd({ ...owner, returnTo: '/admin/packages?page=2' })));
    expect(url).toBe('/admin/login/verify?returnTo=%2Fadmin%2Fpackages%3Fpage%3D2');
    for (const returnTo of [
      '/account',
      '//evil.example',
      'https://evil.example/admin',
      '/admin/login',
    ]) {
      expect(await redirectOf(forms.login(fd({ ...owner, returnTo })))).toBe('/admin/login/verify');
    }
  });

  it('sends an admin who has not enrolled to the enrolment step', async () => {
    expect(await redirectOf(forms.login(fd({ ...owner, email: NEW_ADMIN })))).toBe(
      '/admin/login/enrol',
    );
  });

  it('answers the same for a wrong password, an unknown email and a visitor account', async () => {
    for (const input of [
      { email: owner.email, password: 'not the password' },
      { email: 'nobody@example.test', password: 'whatever it is' },
      visitor,
    ]) {
      const r = await forms.login(fd(input));
      expect(r).toMatchObject({
        status: 'error',
        code: 'invalid_credentials',
        values: { email: input.email },
      });
      expect(JSON.stringify(r)).not.toContain(input.password);
    }
    expect(jar.get('hst_a_mfa')).toBeUndefined();
  });

  it('shows the CAPTCHA slot when the backend asks, and the wait after a 429', async () => {
    let r = await forms.login(fd({ email: owner.email, password: 'wrong 1' }));
    expect(r.status === 'error' && r.captchaRequired).toBeFalsy();
    for (let i = 0; i < 2; i++)
      r = await forms.login(fd({ email: owner.email, password: `wrong ${i}` }));
    expect(r).toMatchObject({ code: 'invalid_credentials', captchaRequired: true });
    for (let i = 0; i < 3; i++)
      r = await forms.login(fd({ email: owner.email, password: `again ${i}` }));
    expect(r).toMatchObject({ code: 'rate_limited', captchaRequired: true });
    expect(r.status === 'error' && r.retryAfter).toBeGreaterThan(0);
  });

  it('refuses a request with no Origin or from another site', async () => {
    requestHeaders = new Headers();
    expect(await forms.login(fd(owner))).toMatchObject({ status: 'error', code: 'forbidden' });
    requestHeaders = new Headers({ origin: 'https://evil.example' });
    expect(await forms.login(fd(owner))).toMatchObject({ status: 'error', code: 'forbidden' });
  });
});

describe('admin login, code step', () => {
  it('sends a visitor without the pending cookie back to the start', async () => {
    expect(await redirectOf(forms.verifyMfa(fd({ code: code() })))).toBe(
      '/admin/login?reason=step',
    );
  });

  it('opens the session with the right code, clears the pending cookie and goes to returnTo', async () => {
    await redirectOf(forms.login(fd(owner)));
    const url = await redirectOf(
      forms.verifyMfa(
        fd({ code: ` ${code().slice(0, 3)} ${code().slice(3)} `, returnTo: '/admin/media' }),
      ),
    );
    expect(url).toBe('/admin/media');
    expect(jar.get('hst_a_mfa')).toBeUndefined();
    expect(jar.all.get('hst_a_at')?.options).toMatchObject({ httpOnly: true, sameSite: 'strict' });
    expect(jar.get('hst_a_rt')).toBeDefined();
  });

  it('says a wrong code is wrong, and starts over after too many', async () => {
    await redirectOf(forms.login(fd(owner)));
    for (let i = 0; i < 4; i++) {
      expect(await forms.verifyMfa(fd({ code: '000000' }))).toMatchObject({
        status: 'error',
        code: 'invalid_code',
      });
    }
    expect(await forms.verifyMfa(fd({ code: '000000' }))).toMatchObject({ code: 'invalid_code' });
    expect(await redirectOf(forms.verifyMfa(fd({ code: code() })))).toBe(
      '/admin/login?reason=step',
    );
    expect(jar.get('hst_a_mfa')).toBeUndefined();
  });

  it('rejects a code that was already used', async () => {
    await signIn();
    jar = memoryJar();
    await redirectOf(forms.login(fd(owner)));
    expect(await forms.verifyMfa(fd({ code: code() }))).toMatchObject({ code: 'invalid_code' });
  });

  it('checks the code format on the server', async () => {
    await redirectOf(forms.login(fd(owner)));
    expect(await forms.verifyMfa(fd({ code: '12ab56' }))).toMatchObject({
      code: 'validation',
      fields: ['code'],
    });
    expect(await forms.verifyMfa(fd({ recoveryCode: 'x' }))).toMatchObject({
      code: 'validation',
      fields: ['recoveryCode'],
    });
  });
});

describe('first-login enrolment', () => {
  it('shows the key, confirms a code, opens the session and hands out ten recovery codes once', async () => {
    await redirectOf(forms.login(fd({ ...owner, email: NEW_ADMIN })));
    const enrolment = await forms.enrolment();
    if (enrolment.status !== 'ready') throw new Error(`enrolment ${enrolment.status}`);
    expect(enrolment.otpauthUri).toMatch(/^otpauth:\/\/totp\//);

    const wrong = await forms.confirmEnrolment(fd({ code: '000000' }));
    expect(wrong).toMatchObject({ status: 'error', code: 'invalid_code' });

    const done = await forms.confirmEnrolment(
      fd({ code: totp(enrolment.secret, clock()), returnTo: '/admin/settings' }),
    );
    if (done.status !== 'enrolled') throw new Error(`confirm ${JSON.stringify(done)}`);
    expect(done.recoveryCodes).toHaveLength(10);
    expect(done.next).toBe('/admin/settings');
    expect(jar.get('hst_a_at')).toBeDefined();
    expect(jar.get('hst_a_mfa')).toBeUndefined();

    // A recovery code works once.
    const recovery = done.recoveryCodes[0] ?? '';
    for (const expected of ['redirect', 'invalid_code']) {
      jar = memoryJar();
      await redirectOf(forms.login(fd({ ...owner, email: NEW_ADMIN })));
      const attempt = forms.verifyMfa(fd({ recoveryCode: recovery.toLowerCase() }));
      if (expected === 'redirect') expect(await redirectOf(attempt)).toBe('/admin');
      else expect(await attempt).toMatchObject({ code: 'invalid_code' });
    }
  });

  it('is not offered to an enrolled admin or without the pending cookie', async () => {
    expect((await forms.enrolment()).status).toBe('missing');
    await redirectOf(forms.login(fd(owner)));
    expect((await forms.enrolment()).status).toBe('not_allowed');
  });
});

describe('admin actions need a full admin session', () => {
  it('refuses keepAlive and reauth with no session, a visitor session or only a password', async () => {
    const check = async () => {
      expect(await forms.keepAlive()).toEqual({ ok: false, code: 'unauthorized' });
      expect(await forms.reauth(fd({ password: owner.password }))).toMatchObject({
        code: 'unauthorized',
      });
    };
    await check();
    const v = await api.auth.login(visitor);
    jar.set('hst_v_at', v.accessToken, {} as never);
    jar.set('hst_v_rt', v.refreshToken, {} as never);
    // Even a visitor token placed in the admin cookie is refused.
    jar.set('hst_a_at', v.accessToken, {} as never);
    await check();
    jar = memoryJar();
    await redirectOf(forms.login(fd(owner)));
    await check();
  });

  it('refuses an admin action posted from another site', async () => {
    await signIn();
    requestHeaders = new Headers({ origin: 'https://evil.example' });
    expect(await forms.keepAlive()).toEqual({ ok: false, code: 'forbidden' });
  });

  it('renews an expired access token inline, and ends after 15 idle minutes', async () => {
    await signIn();
    const before = jar.get('hst_a_rt')?.value;
    now += 6 * 60_000; // access token (5 min) has expired
    jar.delete('hst_a_at');
    const alive = await forms.keepAlive();
    expect(alive).toMatchObject({ ok: true });
    expect(jar.get('hst_a_rt')?.value).not.toBe(before);

    now += 16 * 60_000;
    expect(await forms.keepAlive()).toEqual({ ok: false, code: 'unauthorized' });
    expect(jar.get('hst_a_rt')).toBeUndefined();
  });

  it('asks for the password or a code again before sensitive actions', async () => {
    await signIn();
    const session = await forms.currentAdmin();
    expect(session && forms.hasRecentReauth(session.admin, clock())).toBe(false);

    expect(await forms.reauth(fd({ password: 'wrong password' }))).toMatchObject({
      code: 'invalid_credentials',
    });
    expect(await forms.reauth(fd({ password: owner.password }))).toMatchObject({ status: 'sent' });
    const fresh = await forms.currentAdmin();
    expect(fresh && forms.hasRecentReauth(fresh.admin, clock())).toBe(true);

    now += 6 * 60_000;
    const later = await forms.currentAdmin();
    expect(later && forms.hasRecentReauth(later.admin, clock())).toBe(false);
    nextStep();
    expect(await forms.reauth(fd({ code: code() }))).toMatchObject({ status: 'sent' });
  });
});

describe('admin logout', () => {
  it('ends the session and clears only the admin cookies, even when the backend fails', async () => {
    jar.set('hst_v_rt', 'visitor-refresh', {} as never);
    await signIn();
    const access = jar.get('hst_a_at')?.value ?? '';
    expect(await redirectOf(forms.logout())).toBe('/admin/login?reason=signed-out');
    expect(jar.get('hst_a_at')).toBeUndefined();
    expect(jar.get('hst_a_rt')).toBeUndefined();
    expect(jar.get('hst_v_rt')?.value).toBe('visitor-refresh');
    await expect(api.adminAuth.me(access)).rejects.toMatchObject({ status: 401 });

    nextStep();
    await signIn();
    api = createMockApi({
      env: {
        admin: { ...owner, totpSecret: SECRET, mfaEnrolled: true },
        faults: 'adminAuth.logout=503',
      },
      now: clock,
    });
    expect(await redirectOf(forms.logout())).toBe('/admin/login?reason=signed-out');
    expect(jar.get('hst_a_rt')).toBeUndefined();
  });
});
