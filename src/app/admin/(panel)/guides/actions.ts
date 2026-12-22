'use server';

import type { ContentStatusState } from '@/lib/admin/content-state';
import { runDelete, runSave, runStatusChange } from '@/server/admin/content-actions';
import { guideModule, type GuideFormState } from '@/server/admin/guides';

/* Guides: /admin/guides… (auth-and-admin.md §9). Checks and their order: content-actions.ts. */

export async function saveGuide(_prev: GuideFormState, form: FormData): Promise<GuideFormState> {
  return runSave(guideModule, form);
}

export async function changeGuideStatus(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runStatusChange(guideModule, form);
}

export async function deleteGuide(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runDelete(guideModule, form);
}
