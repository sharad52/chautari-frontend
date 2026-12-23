import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';

const calls: string[] = [];
const revalidatePath = vi.fn();
vi.mock('next/cache', () => ({ revalidatePath }));
vi.mock('@/server/security/csrf', () => ({
  assertSameOrigin: vi.fn(async () => {
    calls.push('origin');
  }),
}));
vi.mock('@/server/session/admin', () => ({
  requireSuperadmin: vi.fn(async (path: string) => {
    calls.push(`session ${path}`);
    return { accessToken: 'tok' };
  }),
}));

const PKG = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const DEP = '33333333-3333-4333-8333-333333333333';
const stored = {
  id: DEP,
  packageId: PKG,
  startDate: '2027-04-01',
  seatsTotal: 10,
  seatsHeld: 0,
  seatsBooked: 3,
  seatsLeft: 7,
  status: 'open' as const,
  version: 4,
};
const departures = {
  list: vi.fn(async (_t: string, packageId: string) => (packageId === PKG ? [stored] : [])),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
};
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return {
    isBackendError: errors.isBackendError,
    getApi: () => ({
      admin: {
        departures,
        packages: { get: vi.fn(async () => ({ slug: 'langtang', destinationId: OTHER })) },
        destinations: { get: vi.fn(async () => ({ slug: 'langtang-valley' })) },
      },
    }),
  };
});

const { runSaveDeparture, runCancelDeparture, runDeleteDeparture } = await import('./departures');

function form(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

beforeEach(() => {
  calls.length = 0;
  vi.clearAllMocks();
});

describe('departure actions', () => {
  it('checks Origin, then ids, then the session, then the fields, then calls the backend', async () => {
    const bad = await runSaveDeparture(
      form({ packageId: 'nope', startDate: '2027-05-01', seatsTotal: '8' }),
    );
    expect(bad.status).toBe('error');
    expect(calls).toEqual(['origin']);

    const invalid = await runSaveDeparture(
      form({ packageId: PKG, startDate: '', seatsTotal: '40' }),
    );
    expect(invalid).toMatchObject({
      status: 'invalid',
      fieldErrors: { startDate: 'Choose a date.' },
    });
    expect(calls).toEqual(['origin', 'origin', `session /admin/packages/${PKG}`]);
    expect(departures.create).not.toHaveBeenCalled();

    departures.create.mockResolvedValueOnce(stored);
    const ok = await runSaveDeparture(
      form({ packageId: PKG, startDate: '2027-05-01', seatsTotal: '8', status: 'closed' }),
    );
    expect(ok).toMatchObject({ status: 'saved', message: 'Date added.' });
    expect(departures.create).toHaveBeenCalledWith('tok', PKG, {
      startDate: '2027-05-01',
      seatsTotal: 8,
      status: 'closed',
    });
    expect(revalidatePath).toHaveBeenCalledWith(`/admin/packages/${PKG}`);
    expect(revalidatePath).toHaveBeenCalledWith('/packages/langtang');
  });

  it('never cancels through the save form', async () => {
    const r = await runSaveDeparture(
      form({
        packageId: PKG,
        id: DEP,
        version: '4',
        startDate: '2027-04-01',
        seatsTotal: '10',
        status: 'cancelled',
      }),
    );
    expect(r.status).toBe('invalid');
    expect(departures.update).not.toHaveBeenCalled();
  });

  it('refuses a date of another package, whichever action is used', async () => {
    for (const run of [runSaveDeparture, runCancelDeparture, runDeleteDeparture]) {
      const r = await run(
        form({
          packageId: OTHER,
          id: DEP,
          version: '4',
          startDate: '2027-04-01',
          seatsTotal: '10',
        }),
      );
      expect(r.status).toBe('error');
    }
    expect(departures.update).not.toHaveBeenCalled();
    expect(departures.remove).not.toHaveBeenCalled();
  });

  it('cancels with the stored day and seats, not posted ones, and asks for the password when told to', async () => {
    departures.update.mockResolvedValueOnce({ ...stored, status: 'cancelled' });
    await runCancelDeparture(
      form({ packageId: PKG, id: DEP, version: '4', startDate: '2030-01-01', seatsTotal: '1' }),
    );
    expect(departures.update).toHaveBeenCalledWith('tok', DEP, {
      startDate: '2027-04-01',
      seatsTotal: 10,
      status: 'cancelled',
      version: 4,
    });
    departures.update.mockRejectedValueOnce(new BackendError(403, 'reauth_required'));
    const again = await runCancelDeparture(form({ packageId: PKG, id: DEP, version: '4' }));
    expect(again.status).toBe('reauth');
  });

  it('explains why a booked date cannot be deleted, and a backend field error in plain words', async () => {
    departures.remove.mockRejectedValueOnce(new BackendError(409, 'in_use'));
    const r = await runDeleteDeparture(form({ packageId: PKG, id: DEP }));
    expect(r).toMatchObject({
      status: 'error',
      message: expect.stringContaining('cannot be deleted'),
    });

    departures.update.mockRejectedValueOnce(
      new BackendError(422, 'validation', {
        fields: [{ path: 'seatsTotal', code: 'below_booked', message: 'x' }],
      }),
    );
    const s = await runSaveDeparture(
      form({ packageId: PKG, id: DEP, version: '4', startDate: '2027-04-01', seatsTotal: '2' }),
    );
    expect(s).toMatchObject({
      status: 'invalid',
      fieldErrors: { seatsTotal: 'There cannot be fewer seats than are booked and held.' },
    });
  });
});
