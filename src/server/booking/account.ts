import 'server-only';
import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { getDictionary } from '@/i18n';
import { parseCancellationReason, type BookingActionState } from '@/lib/booking-form';
import { bookingNumberSchema, type Booking, type Page } from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { assertSameOrigin } from '@/server/security/csrf';
import { isAuthRejection, requireVisitor } from '@/server/session/visitor';

/*
 * The visitor's own bookings. Every call carries the visitor's token; the
 * backend answers another visitor's booking with the same 404 as an unknown
 * number, and so does this site.
 */

export const MY_BOOKINGS = '/account/bookings';
export const myBookingPath = (bookingNumber: string) =>
  `${MY_BOOKINGS}/${encodeURIComponent(bookingNumber)}`;

const PAGE_SIZE = 10;

export async function listMyBookings(page: number): Promise<Page<Booking>> {
  const { accessToken } = await requireVisitor(
    page > 1 ? `${MY_BOOKINGS}?page=${page}` : MY_BOOKINGS,
  );
  try {
    return await getApi().bookings.listMine(accessToken, {
      page,
      pageSize: PAGE_SIZE,
      sort: '-createdAt',
    });
  } catch (e) {
    if (isAuthRejection(e)) redirect(`/login?returnTo=${encodeURIComponent(MY_BOOKINGS)}`);
    throw e;
  }
}

const failed = (message?: string, fieldError?: string, reason?: string): BookingActionState => ({
  status: 'error',
  ...(message ? { message } : {}),
  ...(fieldError ? { fieldError } : {}),
  ...(reason !== undefined ? { reason } : {}),
  at: Date.now(),
});

/** Runs a change on the visitor's own booking and maps the backend's refusals. */
async function change(
  number: string,
  run: (token: string) => Promise<Booking>,
  done: 'cancelled' | 'requested',
  reason?: string,
): Promise<BookingActionState> {
  const here = myBookingPath(number);
  const { accessToken } = await requireVisitor(here);
  try {
    await run(accessToken);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (isAuthRejection(e)) redirect(`/login?returnTo=${encodeURIComponent(here)}`);
    if (e.status === 404) notFound();
    if (e.status === 409) {
      // The status moved on (paid, confirmed, expired…): show the page as it is now.
      revalidatePath(here);
      return failed(getDictionary('en').bookingFlow.mine.errors.notNow);
    }
    return failed(getDictionary('en').bookingFlow.errors.general, undefined, reason);
  }
  revalidatePath(MY_BOOKINGS);
  redirect(`${here}?done=${done}`);
}

/** Cancel while unpaid: Origin, the number, the confirmation tick, the session, then the backend. */
export async function runCancel(form: FormData): Promise<BookingActionState> {
  await assertSameOrigin();
  const number = bookingNumberSchema.safeParse(form.get('booking'));
  if (!number.success) notFound();
  if (form.get('confirm') !== 'yes') {
    return failed(undefined, getDictionary('en').bookingFlow.mine.errors.confirm);
  }
  return change(number.data, (token) => getApi().bookings.cancel(token, number.data), 'cancelled');
}

/** Ask to cancel a confirmed trip, with a reason the agency reads. */
export async function runRequestCancellation(form: FormData): Promise<BookingActionState> {
  await assertSameOrigin();
  const number = bookingNumberSchema.safeParse(form.get('booking'));
  if (!number.success) notFound();
  const parsed = parseCancellationReason(form);
  if (!parsed.ok) return failed(undefined, parsed.error, parsed.reason);
  return change(
    number.data,
    (token) => getApi().bookings.requestCancellation(token, number.data, { reason: parsed.reason }),
    'requested',
    parsed.reason,
  );
}
