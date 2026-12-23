'use server';

import type { StepState } from '@/lib/booking-form';
import { runPay } from '@/server/booking/payment';

/** The Pay button. The checks and their tests are in src/server/booking/payment.ts. */
export async function payAction(_prev: StepState, form: FormData): Promise<StepState> {
  return runPay(form);
}
