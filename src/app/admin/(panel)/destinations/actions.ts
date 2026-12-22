'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import {
  emptyDestinationForm,
  NEW_DESTINATION_CARRY,
  parseDestinationForm,
} from '@/lib/admin/destination-form';
import { carryOf } from '@/server/admin/destinations';
import {
  deleteErrorState,
  publicPathsFor,
  saveErrorState,
  statusErrorMessage,
  type DestinationFormState,
  type DestinationStatusState,
} from '@/server/admin/destination-save';
import { setFlash } from '@/server/admin/flash';
import { getApi, isBackendError } from '@/server/api';
import { assertSameOrigin } from '@/server/security/csrf';
import { requireSuperadmin } from '@/server/session/admin';

/*
 * Destinations: every action checks Origin, then the superadmin session, then
 * validates its input with Zod, then calls the endpoint from the
 * screen-to-endpoint table (docs/architecture/auth-and-admin.md §9), then
 * revalidates the public pages it affected.
 */

const idSchema = z.uuid();
const versionSchema = z.coerce.number().int().min(1);
const statusInput = z.object({
  id: idSchema,
  version: versionSchema,
  action: z.enum(['publish', 'unpublish', 'archive']),
});

const editPath = (id: string) => `/admin/destinations/${id}`;

function revalidatePublic(slugs: string[]) {
  for (const path of publicPathsFor(slugs)) revalidatePath(path);
  revalidatePath('/admin/destinations');
}

/** Create (no id) or update (id + version): POST or PATCH /admin/destinations. */
export async function saveDestination(
  _prev: DestinationFormState,
  form: FormData,
): Promise<DestinationFormState> {
  await assertSameOrigin();
  const rawId = form.get('id');
  const id = rawId === null || rawId === '' ? null : idSchema.safeParse(rawId).data;
  if (id === undefined) {
    return { status: 'error', values: emptyDestinationForm, message: 'Invalid request' };
  }
  const { accessToken } = await requireSuperadmin(id ? editPath(id) : '/admin/destinations/new');
  const api = getApi().admin.destinations;

  // Fields this form does not edit (route, popularity, sharing image) come
  // from the stored item, never from the browser.
  let current = null;
  if (id) {
    try {
      current = await api.get(accessToken, id);
    } catch (e) {
      if (!isBackendError(e)) throw e;
      const values = parseDestinationForm(form, NEW_DESTINATION_CARRY).values;
      return saveErrorState(e, values);
    }
  }
  const { values, result } = parseDestinationForm(
    form,
    current ? carryOf(current) : NEW_DESTINATION_CARRY,
  );
  if (!result.ok) return { status: 'invalid', values, fieldErrors: result.fieldErrors };

  let saved;
  try {
    if (id) {
      const version = versionSchema.safeParse(form.get('version'));
      if (!version.success) return { status: 'error', values, message: 'Invalid request' };
      saved = await api.update(accessToken, id, { ...result.input, version: version.data });
    } else {
      saved = await api.create(accessToken, result.input);
    }
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.code === 'version_conflict' && id) {
      const latest = await api.get(accessToken, id).catch(() => undefined);
      return saveErrorState(e, values, latest);
    }
    return saveErrorState(e, values);
  }

  revalidatePublic([saved.slug, ...(current ? [current.slug] : [])]);
  await setFlash(id ? 'saved' : 'created');
  redirect(editPath(saved.id));
}

/** POST /admin/destinations/{id}/publish | unpublish | archive, with the version shown. */
export async function changeDestinationStatus(
  _prev: DestinationStatusState,
  form: FormData,
): Promise<DestinationStatusState> {
  await assertSameOrigin();
  const input = statusInput.safeParse({
    id: form.get('id'),
    version: form.get('version'),
    action: form.get('action'),
  });
  if (!input.success) return { status: 'error', message: 'Invalid request', at: Date.now() };
  const { id, version, action } = input.data;
  const { accessToken } = await requireSuperadmin(editPath(id));
  let saved;
  try {
    saved = await getApi().admin.destinations.transition(accessToken, id, action, version);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    return { status: 'error', message: statusErrorMessage(e), at: Date.now() };
  }
  revalidatePublic([saved.slug]);
  await setFlash(
    action === 'publish' ? 'published' : action === 'unpublish' ? 'unpublished' : 'archived',
  );
  redirect(editPath(id));
}

/** DELETE /admin/destinations/{id}: never published, nothing depends on it, re-auth first. */
export async function deleteDestination(
  _prev: DestinationStatusState,
  form: FormData,
): Promise<DestinationStatusState> {
  await assertSameOrigin();
  const id = idSchema.safeParse(form.get('id'));
  if (!id.success) return { status: 'error', message: 'Invalid request', at: Date.now() };
  const { accessToken } = await requireSuperadmin(editPath(id.data));
  try {
    await getApi().admin.destinations.remove(accessToken, id.data);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    return deleteErrorState(e, Date.now());
  }
  revalidatePath('/admin/destinations');
  await setFlash('deleted');
  redirect('/admin/destinations');
}
