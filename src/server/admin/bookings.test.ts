import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';
import type { AdminBooking } from '@/lib/schemas';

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
vi.mock('./editor-data', () => ({ loadPackageOptions: vi.fn(async () => []) }));
const get = vi.fn();
const changeStatus = vi.fn();
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return {
    getApi: () => ({ sales: { bookings: { get, changeStatus } } }),
    isBackendError: errors.isBackendError,
  };
});

const { departureWindow, runChangeBookingStatus } = await import('./bookings');

const ID = '77777777-7777-4777-8777-777777777777';
const money = (amount: number) => ({ amount, currency: 'NPR' as const });
const booking = (over: Partial<AdminBooking>) =>
  ({
    id: ID,
    status: 'pending_confirmation',
    allowedTransitions: ['confirmed', 'declined'],
    amountPaid: money(0),
    ...over,
  }) as AdminBooking;
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};

beforeEach(() => {
  calls.length = 0;
  get.mockReset();
  changeStatus.mockReset();
});

describe('departureWindow', () => {
  it('turns the departure filter into Nepal dates', () => {
    expect(departureWindow('upcoming', '2027-01-10')).toEqual({ departureFrom: '2027-01-10' });
    expect(departureWindow('next30', '2027-01-10')).toEqual({
      departureFrom: '2027-01-10',
      departureTo: '2027-02-09',
    });
    expect(departureWindow('past', '2027-01-10')).toEqual({ departureTo: '2027-01-09' });
    expect(departureWindow(undefined, '2027-01-10')).toEqual({});
  });
});

describe('runChangeBookingStatus', () => {
  it('checks origin then session, and sends only an allowed move with the version', async () => {
    get.mockResolvedValue(booking({}));
    changeStatus.mockResolvedValue(booking({ status: 'confirmed' }));
    const r = await runChangeBookingStatus(form({ id: ID, version: '3', to: 'confirmed' }));
    expect(calls).toEqual(['origin', `session /admin/bookings/${ID}`]);
    expect(changeStatus).toHaveBeenCalledWith('tok', ID, { to: 'confirmed', version: 3 });
    expect(r).toMatchObject({ status: 'saved', message: expect.stringMatching(/Confirmed/) });
  });

  it('refuses a move the booking does not allow, before the backend', async () => {
    get.mockResolvedValue(booking({}));
    const r = await runChangeBookingStatus(form({ id: ID, version: '3', to: 'cancelled' }));
    expect(r).toMatchObject({ status: 'error', message: expect.stringMatching(/not allowed/) });
    expect(changeStatus).not.toHaveBeenCalled();
  });

  it('asks for the password again, and reports a stale version as a conflict', async () => {
    get.mockResolvedValue(booking({ status: 'confirmed', allowedTransitions: ['cancelled'] }));
    changeStatus.mockRejectedValueOnce(new BackendError(403, 'reauth_required'));
    expect(
      await runChangeBookingStatus(form({ id: ID, version: '3', to: 'cancelled' })),
    ).toMatchObject({ status: 'reauth' });
    changeStatus.mockRejectedValueOnce(new BackendError(409, 'version_conflict'));
    expect(
      await runChangeBookingStatus(form({ id: ID, version: '2', to: 'cancelled' })),
    ).toMatchObject({ status: 'error', message: expect.stringMatching(/changed this booking/) });
  });

  it('reminds to refund at the provider when a paid booking ends', async () => {
    get.mockResolvedValue(booking({ amountPaid: money(1000) }));
    changeStatus.mockResolvedValue(booking({ status: 'declined', amountPaid: money(1000) }));
    const r = await runChangeBookingStatus(
      form({ id: ID, version: '1', to: 'declined', reason: 'Guide ill' }),
    );
    expect(changeStatus).toHaveBeenCalledWith('tok', ID, {
      to: 'declined',
      version: 1,
      reason: 'Guide ill',
    });
    expect(r).toMatchObject({ message: expect.stringMatching(/payment provider’s dashboard/) });
  });

  it('refuses a bad id or a reason over 500 characters without a session call', async () => {
    expect(
      await runChangeBookingStatus(form({ id: 'x', version: '1', to: 'confirmed' })),
    ).toMatchObject({ status: 'error' });
    expect(
      await runChangeBookingStatus(
        form({ id: ID, version: '1', to: 'confirmed', reason: 'x'.repeat(501) }),
      ),
    ).toMatchObject({ status: 'error', message: expect.stringMatching(/500/) });
    expect(calls).toEqual(['origin', 'origin']);
  });
});
