import { beforeEach, describe, expect, it, vi } from 'vitest';

const headerStore = new Headers();
vi.mock('next/headers', () => ({ headers: async () => headerStore }));
vi.mock('@/server/env', () => ({
  serverEnv: () => ({ siteUrl: 'https://site.example', csrfSecret: 's'.repeat(32) }),
}));

const {
  assertCsrf,
  assertSameOrigin,
  createCsrfToken,
  csrfBinding,
  CsrfError,
  isSameOrigin,
  verifyCsrfToken,
} = await import('./csrf');

const site = 'https://site.example';
const secret = 's'.repeat(32);
const h = (init: Record<string, string>) => new Headers(init);

describe('isSameOrigin', () => {
  it('accepts only an Origin equal to the site origin', () => {
    expect(isSameOrigin(h({ origin: 'https://site.example' }), site)).toBe(true);
    expect(isSameOrigin(h({ origin: 'https://site.example' }), `${site}/`)).toBe(true);
    expect(isSameOrigin(h({ origin: 'https://evil.example' }), site)).toBe(false);
    expect(isSameOrigin(h({ origin: 'http://site.example' }), site)).toBe(false);
    expect(isSameOrigin(h({ origin: 'https://site.example.evil.com' }), site)).toBe(false);
    expect(isSameOrigin(h({ origin: 'null' }), site)).toBe(false);
  });

  it('rejects a request with no Origin header (Next.js would let it through)', () => {
    expect(isSameOrigin(h({}), site)).toBe(false);
    expect(isSameOrigin(h({ referer: 'https://site.example/x' }), site)).toBe(false);
  });
});

describe('assertSameOrigin (Server Actions)', () => {
  beforeEach(() => {
    for (const k of [...headerStore.keys()]) headerStore.delete(k);
  });

  it('passes for the site origin', async () => {
    headerStore.set('origin', 'https://site.example');
    await expect(assertSameOrigin()).resolves.toBeUndefined();
  });

  it('throws CsrfError (403) for another origin or none', async () => {
    headerStore.set('origin', 'https://evil.example');
    await expect(assertSameOrigin()).rejects.toBeInstanceOf(CsrfError);
    headerStore.delete('origin');
    await expect(assertSameOrigin()).rejects.toMatchObject({ status: 403 });
  });
});

describe('CSRF tokens', () => {
  const binding = csrfBinding('session-cookie-value');

  it('verifies a token made for the same binding and secret', () => {
    const token = createCsrfToken(binding, secret);
    expect(verifyCsrfToken(token, binding, secret)).toBe(true);
  });

  it('gives a new token each time', () => {
    expect(createCsrfToken(binding, secret)).not.toBe(createCsrfToken(binding, secret));
  });

  it('rejects a token for another session, another secret, or tampered', () => {
    const token = createCsrfToken(binding, secret);
    expect(verifyCsrfToken(token, csrfBinding('other-session'), secret)).toBe(false);
    expect(verifyCsrfToken(token, binding, 't'.repeat(32))).toBe(false);
    const [nonce, mac] = token.split('.') as [string, string];
    const flipped = `${mac.slice(0, -1)}${mac.endsWith('A') ? 'B' : 'A'}`;
    expect(verifyCsrfToken(`${nonce}.${flipped}`, binding, secret)).toBe(false);
    expect(verifyCsrfToken(`x${nonce}.${mac}`, binding, secret)).toBe(false);
  });

  it.each([undefined, null, 1, '', 'abc', 'a.b.c', '.', `${'a'.repeat(5000)}.b`])(
    'rejects malformed token %j',
    (token) => {
      expect(verifyCsrfToken(token, binding, secret)).toBe(false);
    },
  );

  it('binds an anonymous visitor to a fixed value, and hashes session values', () => {
    expect(csrfBinding(undefined)).toBe('anon');
    expect(csrfBinding('abc')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(csrfBinding('abc')).not.toContain('abc');
  });
});

describe('assertCsrf (custom Route Handlers)', () => {
  const binding = csrfBinding('session');
  const req = (headers: Record<string, string>) =>
    new Request('https://site.example/admin/media/upload', { method: 'POST', headers });

  it('needs both the site Origin and a valid X-CSRF-Token', () => {
    const token = createCsrfToken(binding, secret);
    expect(() =>
      assertCsrf(req({ origin: 'https://site.example', 'x-csrf-token': token }), binding),
    ).not.toThrow();
    expect(() =>
      assertCsrf(req({ origin: 'https://evil.example', 'x-csrf-token': token }), binding),
    ).toThrow(CsrfError);
    expect(() => assertCsrf(req({ origin: 'https://site.example' }), binding)).toThrow(CsrfError);
    expect(() =>
      assertCsrf(req({ origin: 'https://site.example', 'x-csrf-token': 'bad.token' }), binding),
    ).toThrow(CsrfError);
  });
});
