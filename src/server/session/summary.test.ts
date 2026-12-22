import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockApi } from '@/server/api/mock';
import type { BackendApi } from '@/server/api/types';
import { memoryJar, testEnv } from './test-helpers';

let jar = memoryJar();
let api: BackendApi;
let showAdminLoginLink = false;
let now = Date.parse('2026-12-22T10:00:00Z');

vi.mock('next/headers', () => ({ cookies: async () => jar, headers: async () => new Headers() }));
vi.mock('@/server/env', () => ({ serverEnv: () => ({ ...testEnv, showAdminLoginLink }) }));
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return { getApi: () => api, isBackendError: errors.isBackendError };
});

const { sessionSummary } = await import('./summary');
const creds = { email: 'asha@example.test', password: 'a long visitor password' };

async function signIn() {
  const s = await api.auth.login(creds);
  jar.set('hst_v_at', s.accessToken, {} as never);
  jar.set('hst_v_rt', s.refreshToken, {} as never);
  return s;
}

beforeEach(() => {
  jar = memoryJar();
  showAdminLoginLink = false;
  now = Date.parse('2026-12-22T10:00:00Z');
  api = createMockApi({ env: { visitor: creds, faults: '' }, now: () => new Date(now) });
});

describe('sessionSummary', () => {
  it('says signed out, and whether to show the staff link', async () => {
    expect(await sessionSummary()).toEqual({ signedIn: false, showAdminLink: false });
    showAdminLoginLink = true;
    expect(await sessionSummary()).toEqual({ signedIn: false, showAdminLink: true });
  });

  it('gives only a display name and initials, never the email or tokens', async () => {
    const s = await signIn();
    const summary = await sessionSummary();
    expect(summary).toEqual({
      signedIn: true,
      displayName: 'Mock',
      initials: 'MV',
      showAdminLink: false,
    });
    expect(JSON.stringify(summary)).not.toContain(creds.email);
    expect(JSON.stringify(summary)).not.toContain(s.accessToken);
  });

  it('renews an expired access token with the refresh token', async () => {
    const s = await signIn();
    now += 16 * 60_000;
    expect(await sessionSummary()).toMatchObject({ signedIn: true });
    expect(jar.get('hst_v_at')?.value).not.toBe(s.accessToken);
    expect(jar.get('hst_v_rt')?.value).not.toBe(s.refreshToken);
  });

  it('clears the cookies when the refresh token is refused', async () => {
    jar.set('hst_v_at', 'stale', {} as never);
    jar.set('hst_v_rt', 'revoked', {} as never);
    expect(await sessionSummary()).toMatchObject({ signedIn: false });
    expect(jar.get('hst_v_rt')).toBeUndefined();
  });

  it('keeps the cookies when the backend is down', async () => {
    await signIn();
    api = createMockApi({
      env: { visitor: creds, faults: 'auth.me=503' },
      now: () => new Date(now),
    });
    expect(await sessionSummary()).toMatchObject({ signedIn: false });
    expect(jar.get('hst_v_rt')).toBeDefined();
  });
});
