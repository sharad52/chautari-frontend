import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { getDictionary } from '@/i18n';
import { type StepState } from '@/lib/booking-form';
import { bookingNumberSchema, slugSchema, type Booking } from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { serverEnv } from '@/server/env';
import { assertSameOrigin } from '@/server/security/csrf';
import { callContext } from '@/server/session/context';
import { isAuthRejection, requireVisitor, type VisitorSessionInfo } from '@/server/session/visitor';
import { paymentKey } from './keys';
import { bookingPath, paymentPath } from './steps';

/*
 * Payment, provider-neutral. Our server asks the backend for a hosted
 * checkout and sends the browser there; the card or wallet details are typed
 * on the provider's page only. Whether a payment went through is what the
 * backend says after the provider's verified webhook or lookup: the return
 * redirect is recorded, never trusted.
 */

export const confirmationPath = (slug: string, bookingNumber: string) =>
  `${bookingPath(slug)}/confirmation?booking=${encodeURIComponent(bookingNumber)}`;

const MOCK_CHECKOUT =
  /^\/mock-checkout\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The checkout address the browser may be sent to, or null. Real checkouts
 * must be https on a host in PAYMENT_CHECKOUT_HOSTS; the mock's own test page
 * is allowed in mock mode only.
 */
export function checkoutUrl(
  redirectUrl: string,
  allowed: { mock: boolean; hosts: readonly string[] },
): string | null {
  if (redirectUrl.startsWith('/')) {
    return allowed.mock && MOCK_CHECKOUT.test(redirectUrl) ? redirectUrl : null;
  }
  let url: URL;
  try {
    url = new URL(redirectUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const host = url.host.toLowerCase();
  return allowed.hosts.some((h) => h.toLowerCase() === host) ? url.href : null;
}

/** Checkouts that ended without paying. Each new one gets its own idempotency key. */
export const paymentAttempt = (booking: Pick<Booking, 'payments'>) =>
  booking.payments.filter((p) => p.status === 'failed' || p.status === 'cancelled').length;

export type BookingProgress =
  | 'unpaid'
  | 'confirming'
  | 'failed'
  | 'cancelled'
  | 'paid'
  | 'confirmed'
  | 'cancellation_requested'
  | 'booking_cancelled'
  | 'declined'
  | 'expired';

/** What the visitor is told about a booking, from the backend's statuses only. */
export function bookingProgress(booking: Pick<Booking, 'status' | 'payments'>): BookingProgress {
  switch (booking.status) {
    case 'pending_payment': {
      const last = booking.payments.at(-1);
      if (!last) return 'unpaid';
      if (last.status === 'failed') return 'failed';
      if (last.status === 'cancelled') return 'cancelled';
      // initiated or pending: the provider has not told the backend yet.
      // (succeeded with the booking still unpaid would be a backend bug; keep waiting.)
      return 'confirming';
    }
    case 'pending_confirmation':
      return 'paid';
    case 'confirmed':
      return 'confirmed';
    case 'cancellation_requested':
      return 'cancellation_requested';
    case 'cancelled':
      return 'booking_cancelled';
    case 'declined':
      return 'declined';
    case 'expired':
      return 'expired';
  }
}

/**
 * The signed-in visitor's own booking, for a page. Another visitor's booking
 * and an unknown number both end in the same 404. A session the backend
 * refuses goes to login and back to `returnTo`.
 */
export async function myBookingForPage(
  rawNumber: unknown,
  returnTo: string,
): Promise<{ booking: Booking; session: VisitorSessionInfo }> {
  const number = bookingNumberSchema.safeParse(rawNumber);
  if (!number.success) notFound();
  const session = await requireVisitor(returnTo);
  try {
    const booking = await getApi().bookings.getMine(session.accessToken, number.data);
    return { booking, session };
  } catch (e) {
    if (isBackendError(e) && e.status === 404) notFound();
    if (isAuthRejection(e)) redirect(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    throw e;
  }
}

const payFailed = (message: string): StepState => ({
  status: 'error',
  message,
  fieldErrors: {},
  at: Date.now(),
});

/**
 * The Pay button: Origin, the booking number, the session, then a checkout
 * for the booking's stored total (the request carries no amount). The key
 * comes from the visitor, the booking and the attempt, so a double click or
 * a refresh resumes the same checkout instead of opening a second one.
 */
export async function runPay(form: FormData): Promise<StepState> {
  await assertSameOrigin();
  const t = getDictionary('en').bookingFlow.pay;
  const slug = slugSchema.safeParse(form.get('slug'));
  const number = bookingNumberSchema.safeParse(form.get('booking'));
  if (!slug.success || !number.success) return payFailed(t.errors.unavailable);
  const here = paymentPath(slug.data, number.data);
  const { visitor, accessToken } = await requireVisitor(here);
  const api = getApi();
  const ctx = await callContext();
  const done = confirmationPath(slug.data, number.data);

  let target: string | null;
  try {
    const booking = await api.bookings.getMine(accessToken, number.data);
    if (booking.status !== 'pending_payment') redirect(done);
    const key = paymentKey(
      serverEnv().csrfSecret,
      visitor.id,
      number.data,
      paymentAttempt(booking),
    );
    const start = await api.payments.start(accessToken, { bookingNumber: number.data }, key, ctx);
    const env = serverEnv();
    target = checkoutUrl(start.redirectUrl, {
      mock: env.apiMode === 'mock',
      hosts: env.paymentCheckoutHosts,
    });
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (isAuthRejection(e)) redirect(`/login?returnTo=${encodeURIComponent(here)}`);
    if (e.status === 404) notFound();
    // Paid already, a payment still being confirmed, or the hold has ended:
    // the confirmation page says which.
    if (e.status === 409) redirect(done);
    return payFailed(t.errors.unavailable);
  }
  // A checkout address off the allowlist is never followed.
  if (!target) return payFailed(t.errors.unavailable);
  redirect(target);
}
