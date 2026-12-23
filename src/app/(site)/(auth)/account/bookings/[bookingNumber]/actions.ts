'use server';

import type { BookingActionState } from '@/lib/booking-form';
import { runCancel, runRequestCancellation } from '@/server/booking/account';

// Thin entry points; the checks and their tests are in src/server/booking/account.ts.

export async function cancelBookingAction(
  _prev: BookingActionState,
  form: FormData,
): Promise<BookingActionState> {
  return runCancel(form);
}

export async function requestCancellationAction(
  _prev: BookingActionState,
  form: FormData,
): Promise<BookingActionState> {
  return runRequestCancellation(form);
}
