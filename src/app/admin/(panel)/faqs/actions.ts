'use server';

import type { ContentStatusState } from '@/lib/admin/content-state';
import { runDelete, runSave, runStatusChange } from '@/server/admin/content-actions';
import {
  faqModule,
  runSaveFaqOrder,
  type FaqFormState,
  type FaqOrderState,
} from '@/server/admin/faqs';

/* FAQs: /admin/faqs… (auth-and-admin.md §9). Checks and their order: content-actions.ts. */

export async function saveFaq(_prev: FaqFormState, form: FormData): Promise<FaqFormState> {
  return runSave(faqModule, form);
}

export async function changeFaqStatus(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runStatusChange(faqModule, form);
}

export async function deleteFaq(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runDelete(faqModule, form);
}

export async function saveFaqOrder(_prev: FaqOrderState, form: FormData): Promise<FaqOrderState> {
  return runSaveFaqOrder(form);
}
