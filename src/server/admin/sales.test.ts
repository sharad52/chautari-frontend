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
const setStatus = vi.fn();
const list = vi.fn();
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return {
    getApi: () => ({ sales: { visitors: { setStatus }, bookings: { list } } }),
    isBackendError: errors.isBackendError,
  };
});

const { runSetVisitorStatus } = await import('./sales');
const { loadBookingOverview } = await import('./dashboard');

const ID = '88888888-8888-4888-8888-888888888888';
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};

beforeEach(() => {
  calls.length = 0;
  setStatus.mockReset();
  list.mockReset();
});

describe('runSetVisitorStatus', () => {
  it('checks origin then session and disables with the admin token', async () => {
    setStatus.mockResolvedValue({});
    const r = await runSetVisitorStatus(form({ id: ID, action: 'disable' }));
    expect(calls).toEqual(['origin', `session /admin/visitors/${ID}`]);
    expect(setStatus).toHaveBeenCalledWith('tok', ID, 'disable');
    expect(r).toMatchObject({ status: 'saved', message: expect.stringMatching(/logged out/) });
  });

  it('asks for the password again when the backend wants it', async () => {
    setStatus.mockRejectedValue(new BackendError(403, 'reauth_required'));
    expect(await runSetVisitorStatus(form({ id: ID, action: 'disable' }))).toMatchObject({
      status: 'reauth',
    });
  });

  it('refuses an unknown action or id before the session', async () => {
    expect(await runSetVisitorStatus(form({ id: ID, action: 'delete' }))).toMatchObject({
      status: 'error',
    });
    expect(await runSetVisitorStatus(form({ id: 'x', action: 'enable' }))).toMatchObject({
      status: 'error',
    });
    expect(calls).toEqual(['origin', 'origin']);
    expect(setStatus).not.toHaveBeenCalled();
  });
});

describe('loadBookingOverview', () => {
  it('counts what waits for the agency and lists the newest bookings without personal data', async () => {
    list.mockImplementation(async (_t: string, q: { status?: string }) => ({
      total: q.status === 'pending_confirmation' ? 2 : q.status ? 0 : 1,
      items: q.status
        ? []
        : [
            {
              id: ID,
              bookingNumber: 'HST-7K3M9Q',
              snapshot: { packageTitle: 'Langtang', departureDate: '2027-01-10' },
              status: 'pending_payment',
              createdAt: '2026-12-23T00:00:00.000Z',
              leadTraveller: { email: 'asha@example.com' },
            },
          ],
    }));
    const o = await loadBookingOverview({ list }, 'tok');
    expect(o.waiting).toEqual({ toConfirm: 2, cancellationRequests: 0, unpaid: 0 });
    expect(o.recent).toEqual([
      {
        id: ID,
        bookingNumber: 'HST-7K3M9Q',
        packageTitle: 'Langtang',
        departureDate: '2027-01-10',
        status: 'pending_payment',
        createdAt: '2026-12-23T00:00:00.000Z',
      },
    ]);
  });
});
