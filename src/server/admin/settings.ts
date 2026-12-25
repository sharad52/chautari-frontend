import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDictionary } from '@/i18n';
import {
  parseSettingsForm,
  toSettingsFormValues,
  type SettingsFormState,
  type SettingsFormValues,
} from '@/lib/admin/settings-form';
import { getApi, isBackendError } from '@/server/api';
import { assertSameOrigin } from '@/server/security/csrf';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.settings;

export type SettingsDetail = {
  version: number;
  updatedAt: string;
  values: SettingsFormValues;
};

export async function loadSettings(token: string): Promise<SettingsDetail> {
  const s = await getApi().admin.siteSettings.get(token);
  return { version: s.version, updatedAt: s.updatedAt, values: toSettingsFormValues(s) };
}

const versionSchema = z.coerce.number().int().min(1);

/**
 * Save the site settings. Origin → version → session → fields → backend →
 * revalidate the whole site (footer and contact are on every page).
 */
export async function runSaveSettings(form: FormData): Promise<SettingsFormState> {
  await assertSameOrigin();
  const version = versionSchema.safeParse(form.get('version'));
  if (!version.success) return { status: 'error', message: l.errors.general, at: Date.now() };
  const { accessToken } = await requireSuperadmin('/admin/settings');
  const api = getApi().admin.siteSettings;

  let values: SettingsFormValues | undefined;
  try {
    // The header nav, share image and page videos are not edited here: send back what is stored.
    const current = await api.get(accessToken);
    const parsed = parseSettingsForm(form, {
      version: version.data,
      navLinks: current.navLinks,
      pageVideos: current.pageVideos,
      ogImageId: current.defaultSeo.ogImageId ?? null,
    });
    values = parsed.values;
    if (!parsed.result.ok) {
      return {
        status: 'invalid',
        values,
        fieldErrors: parsed.result.fieldErrors,
        at: Date.now(),
      };
    }
    await api.put(accessToken, parsed.result.input);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (values && e.code === 'in_use') {
      return {
        status: 'invalid',
        values,
        fieldErrors: { regions: l.errors.regionInUse },
        at: Date.now(),
      };
    }
    if (values && e.status === 422 && e.fields?.length) {
      const fieldErrors = Object.fromEntries(e.fields.map((f) => [f.path, f.message]));
      return { status: 'invalid', values, fieldErrors, at: Date.now() };
    }
    const message = e.code === 'version_conflict' ? l.errors.conflict : l.errors.general;
    return { status: 'error', message, at: Date.now() };
  }
  revalidatePath('/admin/settings');
  revalidatePath('/', 'layout');
  return { status: 'saved', at: Date.now() };
}
