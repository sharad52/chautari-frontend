import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';
import { memoryJar, RedirectSignal, testEnv } from './test-helpers';

let jar = memoryJar();
const me = vi.fn();
const adminMe = vi.fn();

vi.mock('next/headers', () => ({
  cookies: async () => jar,
  headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }),
}));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
}));
vi.mock('@/server/env', () => ({ serverEnv: () => testEnv }));
vi.mock('@/server/api', () => ({
  getApi: () => ({ auth: { me }, adminAuth: { me: adminMe } }),
  isBackendError: (e: unknown) => e instanceof BackendError,
}));

const { requireVisitor, authenticateVisitor, getVisitorSession } = await import('./visitor');
const { requireSuperadmin, authenticateSuperadmin, getAdminSession } = await import('./admin');

const visitor = { id: 'v1', email: 'asha@example.test', fullName: 'Asha', status: 'active' };
const admin = {
  id: 'a1',
  email: 'owner@example.test',
  name: 'Owner',
  role: 'superadmin',
  status: 'active',
  mfaEnrolled: true,
  idleExpiresAt: '2026-12-22T10:15:00Z',
  absoluteExpiresAt: '2026-12-22T18:00:00Z',
};

async function redirectOf(p: Promise<unknown>): Promise<string> {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  if (!(e instanceof RedirectSignal)) throw new Error(`expected a redirect, got ${String(e)}`);
  return e.url;
}

beforeEach(() => {
  jar = memoryJar();
  me.mockReset();
  adminMe.mockReset();
});

describe('requireVisitor', () => {
  it('sends someone with no session to login, keeping where they were going', async () => {
    expect(await redirectOf(requireVisitor('/account/bookings'))).toBe(
      '/login?returnTo=%2Faccount%2Fbookings',
    );
    expect(me).not.toHaveBeenCalled();
  });

  it('returns the visitor for a valid access token, and passes the client IP on', async () => {
    jar.set('hst_v_at', 'access-1', {} as never);
    me.mockResolvedValue(visitor);
    const s = await requireVisitor('/account');
    expect(s.visitor.email).toBe('asha@example.test');
    expect(me).toHaveBeenCalledWith(
      'access-1',
      expect.objectContaining({ clientIp: '203.0.113.9' }),
    );
  });

  it('sends someone with only a refresh token to the refresh handler', async () => {
    jar.set('hst_v_rt', 'refresh-1', {} as never);
    expect(await redirectOf(requireVisitor('/account'))).toBe('/auth/refresh?returnTo=%2Faccount');
  });

  it('refreshes when the backend rejects the access token', async () => {
    jar.set('hst_v_at', 'stale', {} as never);
    jar.set('hst_v_rt', 'refresh-1', {} as never);
    me.mockRejectedValue(new BackendError(401, 'session_expired'));
    expect(await redirectOf(requireVisitor('/booking/x'))).toBe(
      '/auth/refresh?returnTo=%2Fbooking%2Fx',
    );
  });

  it('never carries an outside returnTo', async () => {
    expect(await redirectOf(requireVisitor('https://evil.example/x'))).toBe(
      '/login?returnTo=%2Faccount',
    );
    expect(await redirectOf(requireVisitor('//evil.example'))).toBe('/login?returnTo=%2Faccount');
  });

  it('treats a backend outage as an error, not as signed out', async () => {
    jar.set('hst_v_at', 'access-1', {} as never);
    me.mockRejectedValue(new BackendError(503, 'server'));
    await expect(getVisitorSession()).rejects.toMatchObject({ status: 503 });
  });

  it('gives Route Handlers a 401 result instead of a redirect', async () => {
    expect(await authenticateVisitor()).toEqual({ ok: false, status: 401 });
    jar.set('hst_v_at', 'access-1', {} as never);
    me.mockResolvedValue(visitor);
    expect(await authenticateVisitor()).toMatchObject({ ok: true, session: { visitor } });
  });
});

describe('requireSuperadmin', () => {
  it('sends someone with no admin session to the admin login', async () => {
    expect(await redirectOf(requireSuperadmin('/admin/packages'))).toBe(
      '/admin/login?returnTo=%2Fadmin%2Fpackages',
    );
  });

  it('returns the admin for a valid admin access token', async () => {
    jar.set('hst_a_at', 'admin-access', {} as never);
    adminMe.mockResolvedValue(admin);
    const s = await requireSuperadmin('/admin');
    expect(s.admin.role).toBe('superadmin');
    expect(adminMe).toHaveBeenCalledWith('admin-access', expect.anything());
  });

  it('does not let a visitor session in, even with a visitor token in the admin cookie', async () => {
    jar.set('hst_v_at', 'visitor-access', {} as never);
    expect(await redirectOf(requireSuperadmin('/admin'))).toBe('/admin/login?returnTo=%2Fadmin');
    expect(adminMe).not.toHaveBeenCalled();

    jar.set('hst_a_at', 'visitor-access', {} as never);
    adminMe.mockRejectedValue(new BackendError(403, 'forbidden'));
    expect(await redirectOf(requireSuperadmin('/admin'))).toBe('/admin/login?returnTo=%2Fadmin');
  });

  it('refuses a session whose role is not superadmin', async () => {
    jar.set('hst_a_at', 'admin-access', {} as never);
    adminMe.mockResolvedValue({ ...admin, role: 'editor' });
    expect(await redirectOf(requireSuperadmin('/admin'))).toBe('/admin/login?returnTo=%2Fadmin');
  });

  it('does not count a pending MFA step as signed in (skipped MFA)', async () => {
    jar.set('hst_a_mfa', 'mfa-token', {} as never);
    expect(await redirectOf(requireSuperadmin('/admin'))).toBe('/admin/login?returnTo=%2Fadmin');
    expect(adminMe).not.toHaveBeenCalled();
  });

  it('sends an expired admin session with a refresh token to the admin refresh handler', async () => {
    jar.set('hst_a_at', 'old', {} as never);
    jar.set('hst_a_rt', 'admin-refresh', {} as never);
    adminMe.mockRejectedValue(new BackendError(401, 'session_expired'));
    expect(await redirectOf(requireSuperadmin('/admin/media'))).toBe(
      '/admin/auth/refresh?returnTo=%2Fadmin%2Fmedia',
    );
  });

  it('keeps returnTo inside /admin', async () => {
    expect(await redirectOf(requireSuperadmin('https://evil.example'))).toBe(
      '/admin/login?returnTo=%2Fadmin',
    );
    expect(await redirectOf(requireSuperadmin('/account'))).toBe('/admin/login?returnTo=%2Fadmin');
  });

  it('gives Route Handlers 401 or the session, and rethrows outages', async () => {
    expect(await authenticateSuperadmin()).toEqual({ ok: false, status: 401 });
    jar.set('hst_a_at', 'admin-access', {} as never);
    adminMe.mockResolvedValue(admin);
    expect(await authenticateSuperadmin()).toMatchObject({ ok: true });
    adminMe.mockRejectedValue(new BackendError(500, 'server'));
    await expect(getAdminSession()).rejects.toMatchObject({ status: 500 });
  });
});
