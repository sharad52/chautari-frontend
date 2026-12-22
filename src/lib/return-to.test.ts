import { describe, expect, it } from 'vitest';
import { safeReturnTo } from './return-to';

const fallback = '/account';

describe('safeReturnTo', () => {
  it('keeps internal paths, with their query and hash', () => {
    expect(safeReturnTo('/booking/ebc-classic-teahouse', fallback)).toBe(
      '/booking/ebc-classic-teahouse',
    );
    expect(safeReturnTo('/account?tab=1#bookings', fallback)).toBe('/account?tab=1#bookings');
    expect(safeReturnTo('/', fallback)).toBe('/');
  });

  it.each([
    ['protocol-relative', '//evil.com'],
    ['backslash', '/\\evil.com'],
    ['backslash later', '/foo\\..\\evil'],
    ['encoded double slash', '/%2F%2Fevil.com'],
    ['encoded backslash', '/%5Cevil.com'],
    ['tab', '/\t/evil.com'],
    ['encoded tab', '/%09/evil.com'],
    ['newline', '/\n/evil.com'],
    ['absolute https', 'https://evil.com'],
    ['absolute http', 'http://evil.com/account'],
    ['javascript', 'javascript:alert(1)'],
    ['data', 'data:text/html,hi'],
    ['relative', 'account'],
    ['empty', ''],
    ['leading space', ' /account'],
    ['bad percent', '/%E0%A4%A'],
    ['too long', `/${'a'.repeat(600)}`],
  ])('falls back for %s', (_, value) => {
    expect(safeReturnTo(value, fallback)).toBe(fallback);
  });

  it.each([undefined, null, 42, ['/account'], { href: '/account' }])(
    'falls back for a non-string %j',
    (value) => {
      expect(safeReturnTo(value, fallback)).toBe(fallback);
    },
  );

  it('never returns to a login or refresh page, which would loop', () => {
    for (const p of [
      '/login',
      '/login?returnTo=/x',
      '/signup',
      '/auth/refresh',
      '/admin/login',
      '/admin/login/verify',
      '/admin/auth/refresh',
    ]) {
      expect(safeReturnTo(p, fallback), p).toBe(fallback);
    }
    expect(safeReturnTo('/loginx', fallback)).toBe('/loginx');
  });

  it('can be limited to /admin', () => {
    const admin = { within: '/admin' } as const;
    expect(safeReturnTo('/admin', '/admin', admin)).toBe('/admin');
    expect(safeReturnTo('/admin/packages?page=2', '/admin', admin)).toBe('/admin/packages?page=2');
    expect(safeReturnTo('/account', '/admin', admin)).toBe('/admin');
    expect(safeReturnTo('/administrator', '/admin', admin)).toBe('/admin');
  });

  it('normalises dot segments before checking', () => {
    expect(safeReturnTo('/admin/../account', '/admin', { within: '/admin' })).toBe('/admin');
    expect(safeReturnTo('/account/../booking/x', fallback)).toBe('/booking/x');
  });
});
