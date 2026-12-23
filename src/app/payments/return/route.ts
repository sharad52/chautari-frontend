import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { bookingNumberSchema, uuidSchema } from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { clearDraft } from '@/server/booking/draft';
import { confirmationPath } from '@/server/booking/payment';
import { callContext } from '@/server/session/context';
import { isAuthRejection, requireVisitor } from '@/server/session/visitor';

/** At most this many query fields, each this long, are passed on to the backend. */
const MAX_FIELDS = 20;
const MAX_LENGTH = 200;

/**
 * Where the payment provider sends the browser back. The return is recorded
 * for the backend, but it is NOT proof of payment: its query (including any
 * "status") is never read here. The confirmation page shows what the backend
 * reports after the provider's verified webhook or lookup.
 */
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const payment = uuidSchema.safeParse(query.get('payment'));
  const number = bookingNumberSchema.safeParse(query.get('booking'));
  if (!payment.success || !number.success) redirect('/account');

  const here = `/payments/return?${new URLSearchParams({
    payment: payment.data,
    booking: number.data,
  }).toString()}`;
  const { accessToken } = await requireVisitor(here);
  const api = getApi();

  const fields: Record<string, string> = {};
  for (const [k, v] of [...query.entries()].slice(0, MAX_FIELDS)) {
    fields[k.slice(0, MAX_LENGTH)] = v.slice(0, MAX_LENGTH);
  }
  try {
    await api.payments.recordReturn(payment.data, fields, await callContext());
  } catch (e) {
    // Recording is a courtesy to the backend; the visitor still sees the status.
    if (!isBackendError(e)) throw e;
  }

  let slug: string;
  try {
    slug = (await api.bookings.getMine(accessToken, number.data)).snapshot.packageSlug;
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (isAuthRejection(e)) redirect(`/login?returnTo=${encodeURIComponent(here)}`);
    // Not this visitor's booking, or no such booking: no hint either way.
    redirect('/account');
  }
  // The booking is made; a new booking of the same trip starts afresh.
  await clearDraft();
  redirect(confirmationPath(slug, number.data));
}
