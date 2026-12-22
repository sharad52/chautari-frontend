import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackendApi } from '@/server/api/types';
import { createMockApi } from '@/server/api/mock';
import { memoryJar, RedirectSignal, testEnv } from '@/server/session/test-helpers';

let jar = memoryJar();
let requestHeaders = new Headers();
let api: BackendApi;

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

const forms = await import('./visitor-forms');

const creds = { email: 'asha@example.test', password: 'a long visitor password' };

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

beforeEach(() => {
  jar = memoryJar();
  requestHeaders = new Headers({
    origin: 'http://localhost:3000',
    'x-forwarded-for': '198.51.100.7',
  });
  api = createMockApi({ env: { visitor: creds, faults: '' } });
});

describe('login', () => {
  it('sets both cookies and goes to the returnTo page', async () => {
    const url = await redirectOf(forms.login(fd({ ...creds, returnTo: '/account?tab=1' })));
    expect(url).toBe('/account?tab=1');
    expect(jar.get('hst_v_at')?.value).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(jar.get('hst_v_rt')?.value).toBeTruthy();
    expect(jar.all.get('hst_v_at')?.options).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });
  });

  it('never follows an outside returnTo', async () => {
    for (const returnTo of [
      '//evil.example',
      'https://evil.example',
      '/\\evil.example',
      '/login',
    ]) {
      jar = memoryJar();
      expect(await redirectOf(forms.login(fd({ ...creds, returnTo })))).toBe('/account');
    }
  });

  it('gives the same answer for a wrong password and an unknown email, keeping only the email', async () => {
    const wrong = await forms.login(fd({ email: creds.email, password: 'not it at all' }));
    const unknown = await forms.login(
      fd({ email: 'nobody@example.test', password: 'whatever it is' }),
    );
    expect(wrong).toMatchObject({
      status: 'error',
      code: 'invalid_credentials',
      values: { email: creds.email },
    });
    expect(unknown).toMatchObject({ status: 'error', code: 'invalid_credentials' });
    expect(JSON.stringify(wrong)).not.toContain('not it at all');
    expect(jar.get('hst_v_at')).toBeUndefined();
  });

  it('reports how long to wait once the backend rate limits', async () => {
    let last = await forms.login(fd({ email: creds.email, password: 'wrong 1' }));
    for (let i = 0; i < 5; i++)
      last = await forms.login(fd({ email: creds.email, password: `wrong ${i}` }));
    expect(last).toMatchObject({ status: 'error', code: 'rate_limited' });
    expect(last.status === 'error' && last.retryAfter).toBeGreaterThan(0);
  });

  it('checks the fields on the server', async () => {
    const r = await forms.login(fd({ email: 'not an email', password: '' }));
    expect(r).toMatchObject({ status: 'error', code: 'validation' });
    expect(r.status === 'error' && r.fields).toEqual(['email', 'password']);
  });

  it('refuses a request from another site, or with no Origin', async () => {
    requestHeaders = new Headers({ origin: 'https://evil.example' });
    expect(await forms.login(fd(creds))).toMatchObject({ status: 'error', code: 'forbidden' });
    requestHeaders = new Headers();
    expect(await forms.login(fd(creds))).toMatchObject({ status: 'error', code: 'forbidden' });
    expect(jar.get('hst_v_at')).toBeUndefined();
  });

  it('shows a server error when the backend is down, without signing in', async () => {
    api = createMockApi({ env: { visitor: creds, faults: 'auth.login=503' } });
    expect(await forms.login(fd(creds))).toMatchObject({ status: 'error', code: 'server' });
  });
});

describe('signup', () => {
  const signup = {
    fullName: 'Maya Tamang',
    email: 'maya@example.test',
    phone: '+977 981-234 5678',
    country: 'NP',
    password: 'a brand new password',
    acceptTerms: 'on',
  };

  it('creates the account and shows the check-your-email page, with no email in the URL', async () => {
    expect(await redirectOf(forms.signup(fd(signup)))).toBe('/signup/check-email');
  });

  it('answers the same for an email that already has an account', async () => {
    expect(await redirectOf(forms.signup(fd({ ...signup, email: creds.email })))).toBe(
      '/signup/check-email',
    );
  });

  it('lists every field that is wrong, and keeps what was typed except the password', async () => {
    const r = await forms.signup(
      fd({
        fullName: 'M',
        email: 'nope',
        phone: '12',
        country: 'XX',
        password: 'short',
        acceptTerms: '',
      }),
    );
    expect(r).toMatchObject({ status: 'error', code: 'validation' });
    expect(r.status === 'error' && [...(r.fields ?? [])].sort()).toEqual(
      ['acceptTerms', 'country', 'email', 'fullName', 'password', 'phone'].sort(),
    );
    expect(r.status === 'error' && r.values).toEqual({
      fullName: 'M',
      email: 'nope',
      phone: '12',
      country: 'XX',
    });
    expect(JSON.stringify(r)).not.toContain('short');
  });
});

describe('password reset and email links', () => {
  it('answers forgot-password the same whether or not the email exists', async () => {
    const known = await forms.forgotPassword(fd({ email: creds.email }));
    const unknown = await forms.forgotPassword(fd({ email: 'nobody@example.test' }));
    expect(known.status).toBe('sent');
    expect(unknown.status).toBe('sent');
  });

  it('asks for matching passwords, and rejects an unknown token as an expired link', async () => {
    const token = 't'.repeat(43);
    const mismatch = await forms.resetPassword(
      fd({ token, password: 'a long new password', confirmPassword: 'a different one!!' }),
    );
    expect(mismatch).toMatchObject({
      status: 'error',
      code: 'validation',
      fields: ['confirmPassword'],
    });
    const expired = await forms.resetPassword(
      fd({ token, password: 'a long new password', confirmPassword: 'a long new password' }),
    );
    expect(expired).toMatchObject({ status: 'error', code: 'expired_link' });
  });

  it('treats an unknown email confirmation token as an expired link', async () => {
    expect(await forms.verifyEmail(fd({ token: 'x'.repeat(43) }))).toMatchObject({
      status: 'error',
      code: 'expired_link',
    });
  });

  it('always says the verification link was sent', async () => {
    expect((await forms.resendVerification(fd({ email: 'nobody@example.test' }))).status).toBe(
      'sent',
    );
  });
});

describe('logout', () => {
  it('ends the session and clears the cookies, even when the backend fails', async () => {
    await redirectOf(forms.login(fd(creds)));
    const access = jar.get('hst_v_at')?.value ?? '';
    expect(await redirectOf(forms.logout())).toBe('/');
    expect(jar.get('hst_v_at')).toBeUndefined();
    expect(jar.get('hst_v_rt')).toBeUndefined();
    await expect(api.auth.me(access)).rejects.toMatchObject({ status: 401 });

    await redirectOf(forms.login(fd(creds)));
    api = createMockApi({ env: { visitor: creds, faults: 'auth.logout=503' } });
    expect(await redirectOf(forms.logout())).toBe('/');
    expect(jar.get('hst_v_rt')).toBeUndefined();
  });

  it('refuses a logout posted from another site', async () => {
    await redirectOf(forms.login(fd(creds)));
    requestHeaders = new Headers({ origin: 'https://evil.example' });
    await expect(forms.logout()).rejects.toMatchObject({ status: 403 });
    expect(jar.get('hst_v_rt')).toBeDefined();
  });
});
