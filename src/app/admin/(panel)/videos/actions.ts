'use server';

import type { VideosFormState } from '@/lib/admin/videos-form';
import { runSaveVideos } from '@/server/admin/videos';

/* Page videos: /admin/videos. Checks and their order: server/admin/videos.ts. */

export async function saveVideos(_prev: VideosFormState, form: FormData): Promise<VideosFormState> {
  return runSaveVideos(form);
}
