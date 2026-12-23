import 'server-only';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDictionary } from '@/i18n';
import { parseMediaForm, type MediaFormState } from '@/lib/admin/media-form';
import type { ContentStatusState } from '@/lib/admin/content-state';
import { parseListParams, type ListParams, type ListSpec } from '@/lib/list-params';
import type { Media, PageMeta } from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { assertSameOrigin } from '@/server/security/csrf';
import { requireSuperadmin } from '@/server/session/admin';
import { setFlash } from './flash';

type RawParams = Record<string, string | string[] | undefined>;
const admin = getDictionary('en').admin;
const l = admin.media;

export const mediaListSpec: ListSpec = {
  sorts: ['createdAt', 'filename'],
  defaultSort: 'createdAt',
  filters: { usage: ['unused'] },
};

export type MediaRow = {
  id: string;
  url: string;
  width: number;
  height: number;
  filename: string;
  alt: string;
  bytes: number;
  usedCount: number;
  createdAt: string;
};

const toRow = (m: Media): MediaRow => ({
  id: m.id,
  url: m.url,
  width: m.width,
  height: m.height,
  filename: m.filename,
  alt: m.defaultAlt,
  bytes: m.bytes,
  usedCount: m.usedBy.length,
  createdAt: m.createdAt,
});

export async function loadMediaList(
  token: string,
  raw: RawParams,
): Promise<{ params: ListParams; page: PageMeta & { items: MediaRow[] } }> {
  const params = parseListParams(raw, mediaListSpec);
  const page = await getApi().admin.media.list(token, {
    page: params.page,
    pageSize: params.pageSize,
    sort: params.sort,
    ...(params.q ? { q: params.q } : {}),
    ...(params.filters.usage === 'unused' ? { unused: true } : {}),
  });
  return { params, page: { ...page, items: page.items.map(toRow) } };
}

/** Where an image is used, with a link to that item's edit screen when there is one. */
export type MediaUse = { type: string; label: string; title: string; href: string | null };

const editPaths: Record<string, (id: string) => string> = {
  destination: (id) => `/admin/destinations/${id}`,
  route: (id) => `/admin/routes/${id}`,
  guide: (id) => `/admin/guides/${id}`,
  package: (id) => `/admin/packages/${id}`,
  page: (id) => `/admin/pages/${id}`,
  testimonial: (id) => `/admin/testimonials/${id}`,
  homepage: () => '/admin/homepage',
  siteSettings: () => '/admin/settings',
};
const uuid = z.uuid();

export function toMediaUse(u: Media['usedBy'][number]): MediaUse {
  const path = editPaths[u.type];
  const label = (l.types as Record<string, string>)[u.type] ?? l.types.other;
  // Ids go into a URL only when they look like our ids (homepage sections use their type).
  const href =
    path && (uuid.safeParse(u.id).success || u.type === 'homepage' || u.type === 'siteSettings')
      ? path(u.id)
      : null;
  const section =
    u.type === 'homepage' ? (admin.homepageSections as Record<string, string>)[u.id] : undefined;
  return { type: u.type, label, title: section ?? (u.title || label), href };
}

export type MediaDetail = MediaRow & {
  mimeType: Media['mimeType'];
  version: number;
  credit: Media['credit'];
  uses: MediaUse[];
};

export async function loadMediaDetail(token: string, id: string): Promise<MediaDetail> {
  const m = await getApi().admin.media.get(token, id);
  return {
    ...toRow(m),
    mimeType: m.mimeType,
    version: m.version,
    credit: m.credit,
    uses: m.usedBy.map(toMediaUse),
  };
}

const idSchema = z.uuid();
const versionSchema = z.coerce.number().int().min(1);

/** Save the default alt text and credit. Origin → ids → session → fields → backend. */
export async function runSaveMedia(form: FormData): Promise<MediaFormState> {
  await assertSameOrigin();
  const id = idSchema.safeParse(form.get('id'));
  const version = versionSchema.safeParse(form.get('version'));
  if (!id.success || !version.success)
    return { status: 'error', message: l.errors.general, at: Date.now() };
  const { accessToken } = await requireSuperadmin(`/admin/media/${id.data}`);
  const { values, result } = parseMediaForm(form, version.data);
  if (!result.ok)
    return { status: 'invalid', values, fieldErrors: result.fieldErrors, at: Date.now() };
  try {
    await getApi().admin.media.update(accessToken, id.data, result.input);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    const message =
      e.code === 'version_conflict'
        ? l.errors.conflict
        : e.status === 404
          ? l.errors.gone
          : l.errors.general;
    if (e.status === 422 && e.fields?.length) {
      const fieldErrors = Object.fromEntries(e.fields.map((f) => [f.path, f.message]));
      return { status: 'invalid', values, fieldErrors, at: Date.now() };
    }
    return { status: 'error', message, at: Date.now() };
  }
  revalidatePath(`/admin/media/${id.data}`);
  revalidatePath('/admin/media');
  // Credits show on public pages that use the image.
  revalidatePath('/', 'layout');
  return { status: 'saved', at: Date.now() };
}

/** Delete an image nothing uses. The dialog asks for the password first; the backend checks both. */
export async function runDeleteMedia(form: FormData): Promise<ContentStatusState> {
  await assertSameOrigin();
  const id = idSchema.safeParse(form.get('id'));
  if (!id.success) return { status: 'error', message: l.errors.general, at: Date.now() };
  const { accessToken } = await requireSuperadmin(`/admin/media/${id.data}`);
  try {
    await getApi().admin.media.remove(accessToken, id.data);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.code === 'reauth_required') return { status: 'reauth', at: Date.now() };
    const message =
      e.code === 'in_use' ? l.errors.inUse : e.status === 404 ? l.errors.gone : l.errors.general;
    return { status: 'error', message, at: Date.now() };
  }
  revalidatePath('/admin/media');
  await setFlash('deleted');
  redirect('/admin/media');
}
