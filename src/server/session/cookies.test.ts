import { describe, expect, it } from 'vitest';
import {
  clearMfaPending,
  clearSession,
  cookieNames,
  cookieOptions,
  readMfaPending,
  readSession,
  writeMfaPending,
  writeSession,
  type CookieJar,
  type CookieOptions,
} from './cookies';

const prod = { isProduction: true, siteUrl: 'https://site.example' };
const devHttp = { isProduction: false, siteUrl: 'http://localhost:3000' };
const devHttps = { isProduction: false, siteUrl: 'https://localhost:3000' };

function memoryJar(): CookieJar & { all: Map<string, { value: string; options: CookieOptions }> } {
  const all = new Map<string, { value: string; options: CookieOptions }>();
  return {
    all,
    get: (name) => {
      const c = all.get(name);
      return c ? { value: c.value } : undefined;
    },
    set: (name, value, options) => {
      all.set(name, { value, options });
    },
    delete: (name) => {
      all.delete(name);
    },
  };
}

const now = new Date('2026-12-22T10:00:00Z');
const tokens = {
  accessToken: 'a'.repeat(43),
  accessTokenExpiresAt: '2026-12-22T10:15:00Z',
  refreshToken: 'r'.repeat(43),
  refreshTokenExpiresAt: '2027-01-21T10:00:00Z',
};

describe('cookieNames', () => {
  it('uses the __Host- prefix in production only', () => {
    const p = cookieNames(true);
    expect(p.visitor).toEqual({ access: '__Host-hst_v_at', refresh: '__Host-hst_v_rt' });
    expect(p.admin).toEqual({
      access: '__Host-hst_a_at',
      refresh: '__Host-hst_a_rt',
      mfa: '__Host-hst_a_mfa',
    });
    const d = cookieNames(false);
    expect(d.visitor.access).toBe('hst_v_at');
    expect(Object.values(d.admin).every((n) => !n.startsWith('__Host-'))).toBe(true);
  });
});

describe('cookieOptions', () => {
  it('is always httpOnly with Path=/ and no Domain', () => {
    for (const kind of ['visitor', 'admin', 'mfa'] as const) {
      for (const env of [prod, devHttp, devHttps]) {
        const o = cookieOptions(kind, 60, env);
        expect(o.httpOnly).toBe(true);
        expect(o.path).toBe('/');
        expect(o).not.toHaveProperty('domain');
      }
    }
  });

  it('is Secure in production, and in development only over https', () => {
    expect(cookieOptions('visitor', 60, prod).secure).toBe(true);
    expect(cookieOptions('visitor', 60, devHttp).secure).toBe(false);
    expect(cookieOptions('visitor', 60, devHttps).secure).toBe(true);
  });

  it('is Lax for visitors (payment redirects) and Strict for admin', () => {
    expect(cookieOptions('visitor', 60, prod).sameSite).toBe('lax');
    expect(cookieOptions('admin', 60, prod).sameSite).toBe('strict');
    expect(cookieOptions('mfa', 60, prod).sameSite).toBe('strict');
  });

  it('never has a negative maxAge', () => {
    expect(cookieOptions('admin', -5, prod).maxAge).toBe(0);
    expect(cookieOptions('admin', 12.7, prod).maxAge).toBe(12);
  });
});

describe('sessions in the jar', () => {
  it('writes both cookies with maxAge = seconds until each token expires', () => {
    const jar = memoryJar();
    writeSession(jar, 'visitor', tokens, now, prod);
    const at = jar.all.get('__Host-hst_v_at');
    const rt = jar.all.get('__Host-hst_v_rt');
    expect(at?.value).toBe(tokens.accessToken);
    expect(at?.options.maxAge).toBe(15 * 60);
    expect(rt?.options.maxAge).toBe(30 * 24 * 60 * 60);
    expect(rt?.options.sameSite).toBe('lax');
  });

  it('keeps visitor and admin sessions apart', () => {
    const jar = memoryJar();
    writeSession(jar, 'visitor', tokens, now, prod);
    writeSession(jar, 'admin', { ...tokens, accessToken: 'b'.repeat(43) }, now, prod);
    expect(jar.all.get('__Host-hst_a_at')?.options.sameSite).toBe('strict');
    expect(readSession(jar, 'admin', prod).access).toBe('b'.repeat(43));
    expect(readSession(jar, 'visitor', prod).access).toBe(tokens.accessToken);

    clearSession(jar, 'visitor', prod);
    expect(readSession(jar, 'visitor', prod)).toEqual({});
    expect(readSession(jar, 'admin', prod).refresh).toBe(tokens.refreshToken);
  });

  it('clears cookies by expiring them with the attributes they were set with', () => {
    // Browsers ignore a Set-Cookie for a __Host- name without Secure and
    // Path=/, so a plain delete would leave the session in place.
    const calls: Array<[string, string, CookieOptions]> = [];
    const jar: CookieJar = {
      get: () => undefined,
      set: (name, value, options) => calls.push([name, value, options]),
      delete: () => {
        throw new Error('delete must not be used');
      },
    };
    clearSession(jar, 'admin', prod);
    clearMfaPending(jar, prod);
    expect(calls.map(([name]) => name)).toEqual([
      '__Host-hst_a_at',
      '__Host-hst_a_rt',
      '__Host-hst_a_mfa',
      '__Host-hst_a_mfa',
    ]);
    for (const [, value, options] of calls) {
      expect(value).toBe('');
      expect(options).toMatchObject({
        maxAge: 0,
        secure: true,
        path: '/',
        httpOnly: true,
        sameSite: 'strict',
      });
    }
  });

  it('ignores development-named cookies in production and the other way round', () => {
    const jar = memoryJar();
    writeSession(jar, 'admin', tokens, now, devHttp);
    expect(readSession(jar, 'admin', prod)).toEqual({});
    expect(readSession(jar, 'admin', devHttp).access).toBe(tokens.accessToken);
  });

  it('treats empty cookie values as absent', () => {
    const jar = memoryJar();
    jar.set('__Host-hst_v_at', '', cookieOptions('visitor', 0, prod));
    expect(readSession(jar, 'visitor', prod)).toEqual({});
  });

  it('holds the MFA step token in its own short Strict cookie', () => {
    const jar = memoryJar();
    writeMfaPending(jar, 'm'.repeat(43), '2026-12-22T10:05:00Z', now, prod);
    const c = jar.all.get('__Host-hst_a_mfa');
    expect(c?.options).toMatchObject({ sameSite: 'strict', maxAge: 300, httpOnly: true });
    expect(readMfaPending(jar, prod)).toBe('m'.repeat(43));
    clearMfaPending(jar, prod);
    expect(readMfaPending(jar, prod)).toBeUndefined();
  });
});
