'use server';

import type { ContentStatusState } from '@/lib/admin/content-state';
import type { MediaFormState } from '@/lib/admin/media-form';
import { runDeleteMedia, runSaveMedia } from '@/server/admin/media';

/* Media library: /admin/media… (auth-and-admin.md §9). Checks and their order: media.ts. */

export async function saveMedia(_prev: MediaFormState, form: FormData): Promise<MediaFormState> {
  return runSaveMedia(form);
}

export async function deleteMedia(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runDeleteMedia(form);
}
