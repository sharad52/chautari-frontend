import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDictionary } from '@/i18n';
import { parseDepartureForm, type DepartureState } from '@/lib/admin/departure-form';
import { getApi, isBackendError, type BackendError } from '@/server/api';
import { assertSameOrigin } from '@/server/security/csrf';
import { requireSuperadmin } from '@/server/session/admin';
import { packagePublicPaths } from './packages';

/*
 * A package's dates, each saved on its own. Same order of checks as every
 * admin action: Origin, ids, the superadmin session, fields, then the backend.
 * The date must belong to the package named in the form; the backend checks
 * bookings, seats and versions again.
 */

const d = getDictionary('en').admin.packages.dates;
const idSchema = z.uuid();
const versionSchema = z.coerce.number().int().min(1);

type Ids = { packageId: string; id: string | null; version: number | null };

function readIds(form: FormData, needsId: boolean): Ids | null {
  const packageId = idSchema.safeParse(form.get('packageId'));
  if (!packageId.success) return null;
  if (!needsId && !form.get('id')) return { packageId: packageId.data, id: null, version: null };
  const id = idSchema.safeParse(form.get('id'));
  const version = versionSchema.safeParse(form.get('version'));
  if (!id.success) return null;
  return { packageId: packageId.data, id: id.data, version: version.success ? version.data : null };
}

const invalidRequest = (): DepartureState => ({
  status: 'error',
  message: d.errors.general,
  at: Date.now(),
});

/** The stored date, only if it is one of this package's dates. */
async function ownDeparture(token: string, packageId: string, id: string) {
  const all = await getApi().admin.departures.list(token, packageId);
  return all.find((x) => x.id === id) ?? null;
}

async function refresh(token: string, packageId: string) {
  revalidatePath(`/admin/packages/${packageId}`);
  revalidatePath('/admin/packages');
  const p = await getApi()
    .admin.packages.get(token, packageId)
    .catch(() => null);
  if (p) for (const path of await packagePublicPaths(p, null, token)) revalidatePath(path);
}

function errorState(err: BackendError, values?: DepartureState): DepartureState {
  const at = Date.now();
  if (err.code === 'reauth_required') return { status: 'reauth', at };
  if (err.status === 422 && err.fields?.length && values?.status === 'invalid') {
    const fieldErrors: Record<string, string> = {};
    for (const f of err.fields) {
      const code = f.code as keyof typeof d.errors.codes;
      fieldErrors[f.path || 'form'] ??= d.errors.codes[code] ?? f.message;
    }
    return { ...values, fieldErrors, at };
  }
  if (err.code === 'version_conflict') return { status: 'error', message: d.errors.conflict, at };
  if (err.code === 'in_use') return { status: 'error', message: d.errors.inUse, at };
  if (err.code === 'invalid_state') return { status: 'error', message: d.errors.cancelled, at };
  if (err.status === 404) return { status: 'error', message: d.errors.gone, at };
  return { status: 'error', message: d.errors.general, at };
}

/** Add a date (no id) or change one (id + version): its day, seats, open or closed. */
export async function runSaveDeparture(form: FormData): Promise<DepartureState> {
  await assertSameOrigin();
  const ids = readIds(form, false);
  if (!ids || (ids.id && ids.version === null)) return invalidRequest();
  const { accessToken } = await requireSuperadmin(`/admin/packages/${ids.packageId}`);
  const { values, result } = parseDepartureForm(form);
  if (!result.ok)
    return { status: 'invalid', values, fieldErrors: result.fieldErrors, at: Date.now() };
  const api = getApi().admin.departures;
  try {
    if (ids.id) {
      if (!(await ownDeparture(accessToken, ids.packageId, ids.id))) return invalidRequest();
      await api.update(accessToken, ids.id, { ...result.input, version: ids.version ?? 0 });
    } else {
      await api.create(accessToken, ids.packageId, result.input);
    }
  } catch (e) {
    if (!isBackendError(e)) throw e;
    return errorState(e, { status: 'invalid', values, fieldErrors: {}, at: 0 });
  }
  await refresh(accessToken, ids.packageId);
  return { status: 'saved', message: ids.id ? d.saved : d.added, at: Date.now() };
}

/** Cancel a date for good. The form asks for the password first; the backend checks it too. */
export async function runCancelDeparture(form: FormData): Promise<DepartureState> {
  await assertSameOrigin();
  const ids = readIds(form, true);
  if (!ids?.id || ids.version === null) return invalidRequest();
  const { accessToken } = await requireSuperadmin(`/admin/packages/${ids.packageId}`);
  try {
    const current = await ownDeparture(accessToken, ids.packageId, ids.id);
    if (!current) return invalidRequest();
    await getApi().admin.departures.update(accessToken, ids.id, {
      startDate: current.startDate,
      seatsTotal: current.seatsTotal,
      status: 'cancelled',
      version: ids.version,
    });
  } catch (e) {
    if (!isBackendError(e)) throw e;
    return errorState(e);
  }
  await refresh(accessToken, ids.packageId);
  return { status: 'saved', message: d.cancelledDone, at: Date.now() };
}

/** Delete a date nobody booked. A booked date is refused (409 in_use): cancel it instead. */
export async function runDeleteDeparture(form: FormData): Promise<DepartureState> {
  await assertSameOrigin();
  const ids = readIds(form, true);
  if (!ids?.id) return invalidRequest();
  const { accessToken } = await requireSuperadmin(`/admin/packages/${ids.packageId}`);
  try {
    if (!(await ownDeparture(accessToken, ids.packageId, ids.id))) return invalidRequest();
    await getApi().admin.departures.remove(accessToken, ids.id);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    return errorState(e);
  }
  await refresh(accessToken, ids.packageId);
  return { status: 'saved', message: d.deleted, at: Date.now() };
}
