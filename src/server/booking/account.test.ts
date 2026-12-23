import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';

class Redirect extends Error {
  constructor(readonly url: string) {
    super(`redirect ${url}`);
  }
}
class NotFound extends Error {}
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
  notFound: () => {
    throw new NotFound();
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
const calls: string[] = [];
vi.mock('@/server/security/csrf', () => ({
  assertSameOrigin: vi.fn(async () => void calls.push('origin')),
}));
vi.mock('@/server/session/visitor', async () => {
  const errors = await import('@/server/api/errors');
  return {
    requireVisitor: vi.fn(async (path: string) => {
      calls.push(`session ${path}`);
      return { accessToken: 'tok', visitor: { id: 'visitor-1' } };
    }),
    isAuthRejection: (e: unknown) =>
      errors.isBackendError(e) && (e.status === 401 || e.status === 403),
  };
});
const cancel = vi.fn();
const requestCancellation = vi.fn();
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return {
    getApi: () => ({ bookings: { cancel, requestCancellation } }),
    isBackendError: errors.isBackendError,
  };
});

const { runCancel, runRequestCancellation } = await import('./account');

const number = 'HST-7K3M9Q';
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};
const outcome = (p: Promise<unknown>) =>
  p.then(
    (v) => v,
    (e: unknown) => e,
  );

beforeEach(() => {
  calls.length = 0;
  cancel.mockReset();
  requestCancellation.mockReset();
});

describe('runCancel', () => {
  it('checks origin then session, cancels with the visitor token and shows the booking', async () => {
    cancel.mockResolvedValue({});
    const r = await outcome(runCancel(form({ booking: number, confirm: 'yes' })));
    expect(calls).toEqual(['origin', `session /account/bookings/${number}`]);
    expect(cancel).toHaveBeenCalledWith('tok', number);
    expect((r as Redirect).url).toBe(`/account/bookings/${number}?done=cancelled`);
  });

  it('needs the tick box, and refuses a bad number before the session', async () => {
    expect(await outcome(runCancel(form({ booking: number })))).toMatchObject({
      status: 'error',
      fieldError: expect.any(String),
    });
    expect(await outcome(runCancel(form({ booking: '../x', confirm: 'yes' })))).toBeInstanceOf(
      NotFound,
    );
    expect(cancel).not.toHaveBeenCalled();
  });

  it("answers another visitor's booking with 404 and a paid one with a plain message", async () => {
    cancel.mockRejectedValue(new BackendError(404, 'not_found'));
    expect(await outcome(runCancel(form({ booking: number, confirm: 'yes' })))).toBeInstanceOf(
      NotFound,
    );
    cancel.mockRejectedValue(new BackendError(409, 'invalid_state'));
    expect(await outcome(runCancel(form({ booking: number, confirm: 'yes' })))).toMatchObject({
      status: 'error',
      message: expect.stringMatching(/cannot be changed/),
    });
  });
});

describe('runRequestCancellation', () => {
  it('sends the trimmed reason and keeps it when the reason is refused', async () => {
    requestCancellation.mockResolvedValue({});
    const r = await outcome(
      runRequestCancellation(form({ booking: number, reason: '  Broke my ankle ' })),
    );
    expect(requestCancellation).toHaveBeenCalledWith('tok', number, { reason: 'Broke my ankle' });
    expect((r as Redirect).url).toBe(`/account/bookings/${number}?done=requested`);

    const bad = await outcome(runRequestCancellation(form({ booking: number, reason: 'x' })));
    expect(bad).toMatchObject({ status: 'error', reason: 'x', fieldError: expect.any(String) });
  });
});
