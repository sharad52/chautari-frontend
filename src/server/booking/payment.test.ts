import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';
import type { Booking, PaymentStatus } from '@/lib/schemas';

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
const calls: string[] = [];
vi.mock('@/server/security/csrf', () => ({
  assertSameOrigin: vi.fn(async () => void calls.push('origin')),
}));
vi.mock('@/server/session/context', () => ({ callContext: async () => ({}) }));
let env = { csrfSecret: 's'.repeat(40), apiMode: 'mock', paymentCheckoutHosts: [] as string[] };
vi.mock('@/server/env', () => ({ serverEnv: () => env }));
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
vi.mock('./draft', () => ({ readDraft: vi.fn(), writeDraft: vi.fn() }));
const getMine = vi.fn();
const start = vi.fn();
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return {
    getApi: () => ({ bookings: { getMine }, payments: { start } }),
    isBackendError: errors.isBackendError,
  };
});

const { bookingProgress, checkoutUrl, paymentAttempt, runPay } = await import('./payment');
const { paymentKey } = await import('./keys');

const PAY_ID = '66666666-6666-4666-8666-666666666666';
const slug = 'langtang-valley-trek';
const number = 'HST-7K3M9Q';
const payment = (status: PaymentStatus['status']): PaymentStatus => ({
  id: PAY_ID,
  status,
  amount: { amount: 124000, currency: 'NPR' },
});
const booking = (status: Booking['status'], payments: PaymentStatus[] = []) =>
  ({ status, payments, bookingNumber: number, snapshot: { packageSlug: slug } }) as Booking;
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};
const outcome = async (p: Promise<unknown>) =>
  p.then(
    (v) => v,
    (e: unknown) => e,
  );

beforeEach(() => {
  calls.length = 0;
  env = { csrfSecret: 's'.repeat(40), apiMode: 'mock', paymentCheckoutHosts: [] };
  getMine.mockReset();
  start.mockReset();
});

describe('checkoutUrl', () => {
  const real = { mock: false, hosts: ['pay.example.com'] };
  it('follows only https checkouts on an allowed host', () => {
    expect(checkoutUrl('https://pay.example.com/c/123', real)).toBe(
      'https://pay.example.com/c/123',
    );
    expect(checkoutUrl('https://PAY.example.com/c', real)).toBe('https://pay.example.com/c');
    expect(checkoutUrl('http://pay.example.com/c', real)).toBeNull();
    expect(checkoutUrl('https://pay.example.com.evil.test/c', real)).toBeNull();
    expect(checkoutUrl('https://user:pw@pay.example.com/c', real)).toBeNull();
    expect(checkoutUrl('javascript:alert(1)', real)).toBeNull();
    expect(checkoutUrl('//pay.example.com/c', real)).toBeNull();
  });

  it('allows the test checkout on this site in mock mode only', () => {
    const path = `/mock-checkout/${PAY_ID}`;
    expect(checkoutUrl(path, { mock: true, hosts: [] })).toBe(path);
    expect(checkoutUrl(path, real)).toBeNull();
    expect(checkoutUrl('/account', { mock: true, hosts: [] })).toBeNull();
  });
});

describe('bookingProgress', () => {
  it('trusts only the backend: a payment not yet reported stays "confirming"', () => {
    expect(bookingProgress(booking('pending_payment'))).toBe('unpaid');
    expect(bookingProgress(booking('pending_payment', [payment('initiated')]))).toBe('confirming');
    expect(bookingProgress(booking('pending_payment', [payment('pending')]))).toBe('confirming');
    expect(bookingProgress(booking('pending_payment', [payment('failed')]))).toBe('failed');
    expect(
      bookingProgress(booking('pending_payment', [payment('failed'), payment('cancelled')])),
    ).toBe('cancelled');
    expect(bookingProgress(booking('pending_confirmation', [payment('succeeded')]))).toBe('paid');
    expect(bookingProgress(booking('expired'))).toBe('expired');
  });

  it('counts each checkout that ended without paying as an attempt', () => {
    expect(paymentAttempt(booking('pending_payment'))).toBe(0);
    expect(
      paymentAttempt(
        booking('pending_payment', [payment('failed'), payment('cancelled'), payment('initiated')]),
      ),
    ).toBe(2);
  });
});

describe('runPay', () => {
  const fields = { slug, booking: number };

  it('checks origin then session, asks for the stored total with a server key, and goes to the checkout', async () => {
    getMine.mockResolvedValue(booking('pending_payment', [payment('failed')]));
    start.mockResolvedValue({ paymentId: PAY_ID, redirectUrl: `/mock-checkout/${PAY_ID}` });
    const r = await outcome(runPay(form({ ...fields, amount: '1' })));
    expect(r).toBeInstanceOf(Redirect);
    expect((r as Redirect).url).toBe(`/mock-checkout/${PAY_ID}`);
    expect(calls).toEqual(['origin', `session /booking/${slug}/pay?booking=${number}`]);
    expect(start).toHaveBeenCalledWith(
      'tok',
      { bookingNumber: number },
      paymentKey('s'.repeat(40), 'visitor-1', number, 1),
      {},
    );
  });

  it('never follows a checkout address off the allowlist', async () => {
    env = { ...env, apiMode: 'http', paymentCheckoutHosts: ['pay.example.com'] };
    getMine.mockResolvedValue(booking('pending_payment'));
    start.mockResolvedValue({ paymentId: PAY_ID, redirectUrl: 'https://evil.test/pay' });
    expect(await outcome(runPay(form(fields)))).toMatchObject({ status: 'error' });
  });

  it('sends a paid or settled booking to its confirmation page instead of paying again', async () => {
    getMine.mockResolvedValue(booking('pending_confirmation', [payment('succeeded')]));
    const r = await outcome(runPay(form(fields)));
    expect((r as Redirect).url).toBe(`/booking/${slug}/confirmation?booking=${number}`);
    expect(start).not.toHaveBeenCalled();

    getMine.mockResolvedValue(booking('pending_payment'));
    start.mockRejectedValue(new BackendError(409, 'invalid_state'));
    const s = await outcome(runPay(form(fields)));
    expect((s as Redirect).url).toBe(`/booking/${slug}/confirmation?booking=${number}`);
  });

  it("answers another visitor's booking with the same 404 as an unknown one", async () => {
    getMine.mockRejectedValue(new BackendError(404, 'not_found'));
    expect(await outcome(runPay(form(fields)))).toBeInstanceOf(NotFound);
  });
});
