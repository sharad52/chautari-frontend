import 'server-only';
import {
  changedFields,
  toFormValues,
  type DestinationFormValues,
} from '@/lib/admin/destination-form';
import { getDictionary } from '@/i18n';
import { adminDestinationSchema } from '@/lib/schemas';
import type { BackendError } from '@/server/api';

const e = getDictionary('en').admin.destinations.errors;

/** What the destination form gets back from saving. Success redirects instead. */
export type DestinationFormState =
  | { status: 'idle' }
  | {
      status: 'invalid';
      values: DestinationFormValues;
      fieldErrors: Record<string, string>;
    }
  | {
      status: 'conflict';
      values: DestinationFormValues;
      theirs: DestinationFormValues;
      theirsVersion: number;
      changed: Array<keyof DestinationFormValues>;
    }
  | { status: 'error'; values: DestinationFormValues; message: string };

/** For publish, unpublish, archive and delete. */
export type DestinationStatusState =
  | { status: 'idle' }
  | { status: 'error'; message: string; at: number }
  | { status: 'reauth'; at: number };

/** Messages for backend field codes we know; the backend's own message otherwise. */
function fieldMessage(path: string, code: string, message: string): string {
  if (code === 'slug_taken') return e.slugTaken;
  if (code === 'unpublished_dependency')
    return path === 'referenceRouteId' ? e.referenceRouteId : e.unpublishedDependency;
  return message;
}

function generalMessage(err: BackendError): string {
  switch (err.status) {
    case 401:
    case 403:
      return e.session;
    case 404:
      return e.notFound;
    case 429:
      return e.rateLimited;
    default:
      return e.server;
  }
}

/**
 * A failed create or update, as form state. The owner's values are always
 * kept. For a conflict, `latest` is the item as stored now (fetched again by
 * the caller); the 409 body's `current` is the fallback.
 */
export function saveErrorState(
  err: BackendError,
  values: DestinationFormValues,
  latest?: unknown,
): DestinationFormState {
  if (err.code === 'version_conflict') {
    const current = adminDestinationSchema.safeParse(latest ?? err.current);
    if (current.success) {
      const theirs = toFormValues(current.data);
      return {
        status: 'conflict',
        values,
        theirs,
        theirsVersion: current.data.version,
        changed: changedFields(values, theirs),
      };
    }
    return { status: 'error', values, message: e.server };
  }
  if (err.code === 'slug_taken') {
    return { status: 'invalid', values, fieldErrors: { slug: e.slugTaken } };
  }
  if ((err.status === 422 || err.status === 409) && err.fields?.length) {
    const fieldErrors: Record<string, string> = {};
    for (const f of err.fields)
      fieldErrors[f.path || 'form'] ??= fieldMessage(f.path, f.code, f.message);
    return { status: 'invalid', values, fieldErrors };
  }
  return { status: 'error', values, message: generalMessage(err) };
}

/** A failed publish, unpublish or archive, in words. */
export function statusErrorMessage(err: BackendError): string {
  if (err.code === 'unpublished_dependency') {
    return err.fields?.some((f) => f.path === 'referenceRouteId')
      ? e.referenceRouteId
      : e.unpublishedDependency;
  }
  if (err.code === 'in_use') return e.inUseArchive;
  if (err.code === 'invalid_state') return e.invalidState;
  if (err.code === 'version_conflict') return getDictionary('en').admin.destinations.conflict.title;
  return generalMessage(err);
}

export function deleteErrorState(err: BackendError, at: number): DestinationStatusState {
  if (err.code === 'reauth_required') return { status: 'reauth', at };
  if (err.code === 'in_use') return { status: 'error', message: e.inUseDelete, at };
  return { status: 'error', message: generalMessage(err), at };
}

/** The public pages a destination change can affect. */
export function publicPathsFor(slugs: Iterable<string>): string[] {
  return [
    '/',
    '/destinations',
    '/sitemap.xml',
    ...[...new Set(slugs)].map((s) => `/destinations/${s}`),
  ];
}
