import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDictionary } from '@/i18n';
import {
  parseVideosForm,
  toVideosFormValues,
  type VideosFormState,
  type VideosFormValues,
} from '@/lib/admin/videos-form';
import { siteSettingsUpdateSchema } from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { assertSameOrigin } from '@/server/security/csrf';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.videos;

export type VideosDetail = { version: number; updatedAt: string; values: VideosFormValues };

/** The page videos live in the site settings; this page edits only them. */
export async function loadVideos(token: string): Promise<VideosDetail> {
  const s = await getApi().admin.siteSettings.get(token);
  return { version: s.version, updatedAt: s.updatedAt, values: toVideosFormValues(s.pageVideos) };
}

const versionSchema = z.coerce.number().int().min(1);

/**
 * Save the page videos. Origin → version → session → fields → backend →
 * revalidate the site. The backend takes the settings whole, so everything
 * else goes back as stored, with the version the form was loaded at: a
 * change made meanwhile in Site settings is a conflict, never overwritten.
 */
export async function runSaveVideos(form: FormData): Promise<VideosFormState> {
  await assertSameOrigin();
  const version = versionSchema.safeParse(form.get('version'));
  if (!version.success) return { status: 'error', message: l.errors.general, at: Date.now() };
  const { accessToken } = await requireSuperadmin('/admin/videos');
  const api = getApi().admin.siteSettings;

  const parsed = parseVideosForm(form);
  if (!parsed.result.ok) {
    return {
      status: 'invalid',
      values: parsed.values,
      fieldErrors: parsed.result.fieldErrors,
      at: Date.now(),
    };
  }
  const { pageVideos } = parsed.result;
  try {
    const current = await api.get(accessToken);
    const input = siteSettingsUpdateSchema.safeParse({
      ...current,
      version: version.data,
      pageVideos,
    });
    if (!input.success) return { status: 'error', message: l.errors.general, at: Date.now() };
    await api.put(accessToken, input.data);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.status === 422 && e.fields?.length) {
      const fieldErrors = Object.fromEntries(
        e.fields.map((f) => [
          f.path.replace(/^pageVideos\./, '').replace(/\.youtubeId$/, '.url'),
          f.message,
        ]),
      );
      return { status: 'invalid', values: parsed.values, fieldErrors, at: Date.now() };
    }
    const message = e.code === 'version_conflict' ? l.errors.conflict : l.errors.general;
    return { status: 'error', message, at: Date.now() };
  }
  revalidatePath('/admin/videos');
  revalidatePath('/', 'layout');
  return { status: 'saved', at: Date.now() };
}
