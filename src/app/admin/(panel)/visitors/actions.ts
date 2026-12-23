'use server';

import type { SalesActionState } from '@/lib/admin/sales-state';
import { runSetVisitorStatus } from '@/server/admin/sales';

/** Thin entry point; the checks and their tests are in src/server/admin/sales.ts. */
export async function setVisitorStatusAction(
  _prev: SalesActionState,
  form: FormData,
): Promise<SalesActionState> {
  return runSetVisitorStatus(form);
}
