'use server';

import type { StepState } from '@/lib/booking-form';
import { runConfirm, runDetails, runQuote } from '@/server/booking/steps';

// Thin Server Action entry points for useActionState. The checks and their
// tests are in src/server/booking/steps.ts.

export async function quoteAction(_prev: StepState, form: FormData): Promise<StepState> {
  return runQuote(form);
}

export async function detailsAction(_prev: StepState, form: FormData): Promise<StepState> {
  return runDetails(form);
}

export async function confirmAction(_prev: StepState, form: FormData): Promise<StepState> {
  return runConfirm(form);
}
