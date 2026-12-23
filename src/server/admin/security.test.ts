import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';

const calls: string[] = [];
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/server/security/csrf', () => ({
  assertSameOrigin: vi.fn(async () => void calls.push('origin')),
}));
vi.mock('@/server/session/admin', () => ({
  requireSuperadmin: vi.fn(async (path: string) => {
    calls.push(`session ${path}`);
    return { accessToken: 'tok' };
  }),
}));
vi.mock('@/server/session/context', () => ({
  callContext: vi.fn(async () => ({ requestId: 'req-1', userAgent: 'Firefox' })),
}));
const adminAuth = {
  changePassword: vi.fn(),
  newRecoveryCodes: vi.fn(),
  listSessions: vi.fn(),
  revokeSession: vi.fn(),
  revokeOtherSessions: vi.fn(),
  mfaRotateStart: vi.fn(),
  mfaRotateConfirm: vi.fn(),
};
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return { getApi: () => ({ adminAuth }), isBackendError: errors.isBackendError };
});

const s = await import('./security');

const SESSION = '22222222-2222-4222-8222-222222222222';
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};
const good = {
  currentPassword: 'my old password',
  newPassword: 'a brand new password',
  confirmPassword: 'a brand new password',
};

beforeEach(() => {
  calls.length = 0;
  Object.values(adminAuth).forEach((f) => f.mockReset());
});

describe('deviceSummary', () => {
  it('names the browser and system in words', () => {
    expect(
      s.deviceSummary(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0',
      ),
    ).toBe('Edge on Windows');
    expect(
      s.deviceSummary(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('Safari on iPhone or iPad');
    expect(
      s.deviceSummary('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0'),
    ).toBe('Firefox on Linux');
    expect(s.deviceSummary(undefined)).toBe('Unknown browser');
    expect(s.deviceSummary('curl/8.0')).toBe('Unknown browser');
  });
});

describe('runChangePassword', () => {
  it('checks the origin, the form, then the session, and sends only the two passwords', async () => {
    adminAuth.changePassword.mockResolvedValue(undefined);
    const r = await s.runChangePassword(form(good));
    expect(calls).toEqual(['origin', 'session /admin/security']);
    expect(adminAuth.changePassword).toHaveBeenCalledWith(
      'tok',
      { currentPassword: good.currentPassword, newPassword: good.newPassword },
      { requestId: 'req-1', userAgent: 'Firefox' },
    );
    expect(r).toMatchObject({ status: 'saved', message: expect.stringMatching(/signed out/) });
  });

  it('marks a short or mismatched new password before calling the backend', async () => {
    const r = await s.runChangePassword(
      form({ currentPassword: 'x', newPassword: 'short', confirmPassword: 'other' }),
    );
    expect(r).toMatchObject({
      status: 'error',
      fields: { newPassword: expect.any(String), confirmPassword: expect.any(String) },
    });
    expect(calls).toEqual(['origin']);
    expect(adminAuth.changePassword).not.toHaveBeenCalled();
  });

  it('maps the backend field errors and the rate limit', async () => {
    adminAuth.changePassword.mockRejectedValueOnce(
      new BackendError(422, 'validation', {
        fields: [{ path: 'currentPassword', code: 'incorrect', message: 'incorrect' }],
      }),
    );
    expect(await s.runChangePassword(form(good))).toMatchObject({
      fields: { currentPassword: 'That is not your current password.' },
    });
    adminAuth.changePassword.mockRejectedValueOnce(
      new BackendError(422, 'validation', {
        fields: [{ path: 'newPassword', code: 'reused', message: 'reused' }],
      }),
    );
    expect(await s.runChangePassword(form(good))).toMatchObject({
      fields: { newPassword: expect.stringMatching(/not used/) },
    });
    adminAuth.changePassword.mockRejectedValueOnce(
      new BackendError(429, 'rate_limited', { retryAfter: 600 }),
    );
    expect(await s.runChangePassword(form(good))).toMatchObject({
      status: 'error',
      message: expect.stringMatching(/Wait 10 minutes/),
    });
  });
});

describe('recovery codes and the new authenticator', () => {
  it('asks for a re-auth, then returns the codes once', async () => {
    adminAuth.newRecoveryCodes.mockRejectedValueOnce(new BackendError(403, 'reauth_required'));
    expect(await s.runNewRecoveryCodes()).toMatchObject({ status: 'reauth', method: 'any' });
    adminAuth.newRecoveryCodes.mockResolvedValueOnce({ recoveryCodes: ['AAAAA-22222'] });
    expect(await s.runNewRecoveryCodes()).toMatchObject({
      status: 'codes',
      codes: ['AAAAA-22222'],
    });
  });

  it('asks for a code re-auth to start a move, and draws the QR code on the server', async () => {
    adminAuth.mfaRotateStart.mockRejectedValueOnce(new BackendError(403, 'reauth_required'));
    expect(await s.runStartRotation()).toMatchObject({ status: 'reauth', method: 'code' });
    adminAuth.mfaRotateStart.mockResolvedValueOnce({
      otpauthUri: 'otpauth://totp/himalayanstoriestrek:o?secret=JBSWY3DPEHPK3PXP',
      secret: 'JBSWY3DPEHPK3PXP',
    });
    const r = await s.runStartRotation();
    expect(r).toMatchObject({ status: 'rotation', secret: 'JBSWY3DPEHPK3PXP' });
    // The answer carries the drawing, not the otpauth address.
    expect(JSON.stringify(r)).not.toContain('otpauth://');
  });

  it('confirms with a 6-digit code and explains a wrong or lapsed one', async () => {
    expect(await s.runConfirmRotation(form({ code: '12' }))).toMatchObject({
      fields: { code: expect.any(String) },
    });
    expect(adminAuth.mfaRotateConfirm).not.toHaveBeenCalled();
    adminAuth.mfaRotateConfirm.mockRejectedValueOnce(new BackendError(422, 'validation'));
    expect(await s.runConfirmRotation(form({ code: '123 456' }))).toMatchObject({
      fields: { code: expect.stringMatching(/did not match/) },
    });
    expect(adminAuth.mfaRotateConfirm).toHaveBeenCalledWith(
      'tok',
      { code: '123456' },
      expect.anything(),
    );
    adminAuth.mfaRotateConfirm.mockRejectedValueOnce(new BackendError(409, 'invalid_state'));
    expect(await s.runConfirmRotation(form({ code: '123456' }))).toMatchObject({
      status: 'error',
      message: expect.stringMatching(/10 minutes/),
    });
    adminAuth.mfaRotateConfirm.mockResolvedValueOnce(undefined);
    expect(await s.runConfirmRotation(form({ code: '123456' }))).toMatchObject({ status: 'saved' });
  });
});

describe('sessions', () => {
  it('refuses a bad id before the session check and treats a gone session as done', async () => {
    expect(await s.runRevokeSession(form({ id: 'not-an-id' }))).toMatchObject({ status: 'error' });
    expect(calls).toEqual(['origin']);
    adminAuth.revokeSession.mockRejectedValueOnce(new BackendError(404, 'not_found'));
    expect(await s.runRevokeSession(form({ id: SESSION }))).toMatchObject({
      status: 'saved',
      message: 'That session had already ended.',
    });
    adminAuth.revokeSession.mockRejectedValueOnce(new BackendError(409, 'invalid_state'));
    expect(await s.runRevokeSession(form({ id: SESSION }))).toMatchObject({
      message: expect.stringMatching(/Log out/),
    });
  });

  it('lists sessions with the device in words and this one first, never the raw string', async () => {
    adminAuth.listSessions.mockResolvedValue([
      {
        id: 'a',
        createdAt: '2026-12-22T08:00:00Z',
        lastSeenAt: '2026-12-22T09:00:00Z',
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0',
        ipPrefix: '203.0.113.0/24',
        current: false,
      },
      {
        id: 'b',
        createdAt: '2026-12-22T07:00:00Z',
        lastSeenAt: '2026-12-22T07:00:00Z',
        current: true,
      },
    ]);
    const rows = await s.loadSessions('tok');
    expect(rows.map((r) => [r.id, r.device, r.current])).toEqual([
      ['b', 'Unknown browser', true],
      ['a', 'Firefox on Linux', false],
    ]);
    expect(JSON.stringify(rows)).not.toContain('X11');
  });
});
