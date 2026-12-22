import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';
import { memoryJar, testEnv } from './test-helpers';

let jar = memoryJar();
const visitorRefresh = vi.fn();
const adminRefresh = vi.fn();

vi.mock('next/headers', () => ({
  cookies: async () => jar,
  headers: async () => new Headers(),
}));
vi.mock('@/server/env', () => ({ serverEnv: () => testEnv }));
vi.mock('@/server/api', () => ({
  getApi: () => ({ auth: { refresh: visitorRefresh }, adminAuth: { refresh: adminRefresh } }),
  isBackendError: (e: unknown) => e instanceof BackendError,
}));

const { handleRefresh } = await import('./refresh');

const pair = {
  accessToken: 'new-access',
  accessTokenExpiresAt: '2099-01-01T00:15:00Z',
  refreshToken: 'new-refresh',
  refreshTokenExpiresAt: '2099-01-31T00:00:00Z',
};
const req = (path: string) => new Request(`http://localhost:3000${path}`);

beforeEach(() => {
  jar = memoryJar();
  visitorRefresh.mockReset();
  adminRefresh.mockReset();
});

describe('handleRefresh', () => {
  it('rotates the tokens and goes back with a 303', async () => {
    jar.set('hst_v_rt', 'old-refresh', {} as never);
    visitorRefresh.mockResolvedValue(pair);
    const res = await handleRefresh(req('/auth/refresh?returnTo=%2Faccount%2Fbookings'), 'visitor');
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('http://localhost:3000/account/bookings');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(visitorRefresh).toHaveBeenCalledWith('old-refresh', expect.anything());
    expect(jar.get('hst_v_at')?.value).toBe('new-access');
    expect(jar.get('hst_v_rt')?.value).toBe('new-refresh');
  });

  it('ignores an outside returnTo', async () => {
    jar.set('hst_v_rt', 'old-refresh', {} as never);
    visitorRefresh.mockResolvedValue(pair);
    const res = await handleRefresh(req('/auth/refresh?returnTo=%2F%2Fevil.example'), 'visitor');
    expect(res.headers.get('location')).toBe('http://localhost:3000/account');
  });

  it('clears both cookies and sends to login when the refresh is refused', async () => {
    jar.set('hst_v_at', 'old-access', {} as never);
    jar.set('hst_v_rt', 'old-refresh', {} as never);
    visitorRefresh.mockRejectedValue(new BackendError(401, 'unauthorized'));
    const res = await handleRefresh(req('/auth/refresh?returnTo=%2Faccount'), 'visitor');
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/login?returnTo=%2Faccount&reason=expired',
    );
    expect(jar.get('hst_v_at')).toBeUndefined();
    expect(jar.get('hst_v_rt')).toBeUndefined();
  });

  it('sends to login without calling the backend when there is no refresh cookie', async () => {
    const res = await handleRefresh(req('/auth/refresh'), 'visitor');
    expect(res.headers.get('location')).toBe('http://localhost:3000/login?returnTo=%2Faccount');
    expect(visitorRefresh).not.toHaveBeenCalled();
  });

  it('keeps the admin flow inside /admin and its own cookies', async () => {
    jar.set('hst_a_rt', 'admin-refresh', {} as never);
    jar.set('hst_v_rt', 'visitor-refresh', {} as never);
    adminRefresh.mockResolvedValue(pair);
    const res = await handleRefresh(req('/admin/auth/refresh?returnTo=%2Faccount'), 'admin');
    expect(res.headers.get('location')).toBe('http://localhost:3000/admin');
    expect(adminRefresh).toHaveBeenCalledWith('admin-refresh', expect.anything());
    expect(jar.get('hst_a_at')?.value).toBe('new-access');
    expect(jar.get('hst_v_rt')?.value).toBe('visitor-refresh');

    adminRefresh.mockRejectedValue(new BackendError(401, 'session_expired'));
    const failed = await handleRefresh(
      req('/admin/auth/refresh?returnTo=%2Fadmin%2Fmedia'),
      'admin',
    );
    expect(failed.headers.get('location')).toBe(
      'http://localhost:3000/admin/login?returnTo=%2Fadmin%2Fmedia&reason=expired',
    );
    expect(jar.get('hst_a_rt')).toBeUndefined();
    expect(jar.get('hst_v_rt')?.value).toBe('visitor-refresh');
  });

  it('does not log anyone out because the backend is down', async () => {
    jar.set('hst_v_rt', 'old-refresh', {} as never);
    visitorRefresh.mockRejectedValue(new BackendError(503, 'server'));
    await expect(handleRefresh(req('/auth/refresh'), 'visitor')).rejects.toMatchObject({
      status: 503,
    });
    expect(jar.get('hst_v_rt')?.value).toBe('old-refresh');
  });
});
