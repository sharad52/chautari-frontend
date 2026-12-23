'use server';

import type { SalesActionState } from '@/lib/admin/sales-state';
import { runChangeBookingStatus } from '@/server/admin/bookings';

/** Thin entry point; the checks and their tests are in src/server/admin/bookings.ts. */
export async function changeBookingStatusAction(
  _prev: SalesActionState,
  form: FormData,
): Promise<SalesActionState> {
  return runChangeBookingStatus(form);
}
