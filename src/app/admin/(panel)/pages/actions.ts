'use server';

import type { ContentStatusState } from '@/lib/admin/content-state';
import { runDelete, runSave, runStatusChange } from '@/server/admin/content-actions';
import { pageModule, type PageFormState } from '@/server/admin/pages';

/* Pages: /admin/pages… (auth-and-admin.md §9). Checks and their order: content-actions.ts. */

export async function savePage(_prev: PageFormState, form: FormData): Promise<PageFormState> {
  return runSave(pageModule, form);
}

export async function changePageStatus(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runStatusChange(pageModule, form);
}

export async function deletePage(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runDelete(pageModule, form);
}
