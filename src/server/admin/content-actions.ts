import 'server-only';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { ContentCopy } from '@/i18n/en';
import type { ContentFormState, ContentStatusState } from '@/lib/admin/content-state';
import { isBackendError, type BackendError } from '@/server/api';
import type { StatusAction } from '@/lib/schemas';
import { assertSameOrigin } from '@/server/security/csrf';
import { requireSuperadmin } from '@/server/session/admin';
import { setFlash } from './flash';

/*
 * The save, status and delete steps every admin content module shares
 * (docs/architecture/admin-module-pattern.md §3). Each Server Action file
 * calls these with its module, so the order of checks is the same
 * everywhere: Origin, then ids and versions, then the superadmin session,
 * then the fields, then the backend, then revalidation.
 */

export type FormResult<I> =
  { ok: true; input: I } | { ok: false; fieldErrors: Record<string, string> };

export type ContentMessages = ContentCopy['errors'] & { conflictTitle: string };

/** The backend calls one module needs, with the version passed separately. */
export interface ContentStore<A, I> {
  get(token: string, id: string): Promise<A>;
  create(token: string, input: I): Promise<A>;
  update(token: string, id: string, input: I, version: number): Promise<A>;
  remove(token: string, id: string): Promise<void>;
  transition(token: string, id: string, action: StatusAction, version: number): Promise<A>;
}

export interface ContentModule<V, I, A extends { id: string; version: number }, C> {
  /** e.g. "/admin/destinations": the list; edit screens are `${listPath}/${id}`. */
  listPath: string;
  store: () => ContentStore<A, I>;
  parse: (form: FormData, carry: C) => { values: V; result: FormResult<I> };
  /** Fields the form does not edit, taken from the stored item. */
  carryOf: (stored: A) => C;
  newCarry: C;
  emptyValues: V;
  toFormValues: (stored: A) => V;
  changed: (mine: V, theirs: V) => string[];
  /** Parses the stored item from a 409 body or a fresh GET. */
  parseStored: (raw: unknown) => A | null;
  /** Public pages to revalidate after a change; `previous` is the item before it. */
  publicPaths: (saved: A, previous: A | null, token: string) => string[] | Promise<string[]>;
  messages: ContentMessages;
}

const idSchema = z.uuid();
const versionSchema = z.coerce.number().int().min(1);
const statusInput = z.object({
  id: idSchema,
  version: versionSchema,
  action: z.enum(['publish', 'unpublish', 'archive']),
});
const INVALID = 'Invalid request';

function generalMessage(err: BackendError, m: ContentMessages): string {
  switch (err.status) {
    case 401:
    case 403:
      return m.session;
    case 404:
      return m.notFound;
    case 429:
      return m.rateLimited;
    default:
      return m.server;
  }
}

function dependencyMessage(path: string, m: ContentMessages): string {
  return m.dependencyFields[path] ?? m.unpublishedDependency;
}

/**
 * A failed create or update, as form state. The owner's values are always
 * kept. For a conflict, `latest` is the item as stored now (fetched again);
 * the 409 body's `current` is the fallback.
 */
export function saveErrorState<V, A extends { id: string; version: number }>(
  mod: Pick<
    ContentModule<V, unknown, A, unknown>,
    'parseStored' | 'toFormValues' | 'changed' | 'messages'
  >,
  err: BackendError,
  values: V,
  latest?: unknown,
): ContentFormState<V> {
  const m = mod.messages;
  if (err.code === 'version_conflict') {
    const stored = mod.parseStored(latest ?? err.current);
    if (!stored) return { status: 'error', values, message: m.server };
    const theirs = mod.toFormValues(stored);
    return {
      status: 'conflict',
      values,
      theirs,
      theirsVersion: stored.version,
      changed: mod.changed(values, theirs),
    };
  }
  if (err.code === 'slug_taken') {
    return { status: 'invalid', values, fieldErrors: { slug: m.slugTaken } };
  }
  if ((err.status === 422 || err.status === 409) && err.fields?.length) {
    const fieldErrors: Record<string, string> = {};
    for (const f of err.fields) {
      const message =
        f.code === 'slug_taken'
          ? m.slugTaken
          : f.code === 'unpublished_dependency'
            ? dependencyMessage(f.path, m)
            : f.code === 'not_found'
              ? m.fieldNotFound
              : f.code === 'mismatch'
                ? m.fieldMismatch
                : f.message;
      fieldErrors[f.path || 'form'] ??= message;
    }
    return { status: 'invalid', values, fieldErrors };
  }
  return { status: 'error', values, message: generalMessage(err, m) };
}

/** A failed publish, unpublish or archive, in words. */
export function statusErrorMessage(err: BackendError, m: ContentMessages): string {
  if (err.code === 'unpublished_dependency') {
    const field = err.fields?.find((f) => m.dependencyFields[f.path]);
    return field ? dependencyMessage(field.path, m) : m.unpublishedDependency;
  }
  if (err.code === 'in_use') return m.inUseArchive;
  if (err.code === 'invalid_state') return m.invalidState;
  if (err.code === 'version_conflict') return m.conflictTitle;
  return generalMessage(err, m);
}

export function deleteErrorState(
  err: BackendError,
  m: ContentMessages,
  at: number,
): ContentStatusState {
  if (err.code === 'reauth_required') return { status: 'reauth', at };
  if (err.code === 'in_use') return { status: 'error', message: m.inUseDelete, at };
  return { status: 'error', message: generalMessage(err, m), at };
}

function revalidateAll(paths: string[], listPath: string) {
  for (const p of new Set(paths)) revalidatePath(p);
  revalidatePath(listPath);
}

/** Create (no id) or update (id + version). Redirects to the edit screen on success. */
export async function runSave<V, I, A extends { id: string; version: number }, C>(
  mod: ContentModule<V, I, A, C>,
  form: FormData,
): Promise<ContentFormState<V>> {
  await assertSameOrigin();
  const rawId = form.get('id');
  const id = rawId === null || rawId === '' ? null : idSchema.safeParse(rawId).data;
  if (id === undefined) return { status: 'error', values: mod.emptyValues, message: INVALID };
  const { accessToken } = await requireSuperadmin(
    id ? `${mod.listPath}/${id}` : `${mod.listPath}/new`,
  );
  const store = mod.store();

  // Fields this form does not edit come from the stored item, never from the browser.
  let previous: A | null = null;
  if (id) {
    try {
      previous = await store.get(accessToken, id);
    } catch (e) {
      if (!isBackendError(e)) throw e;
      return saveErrorState(mod, e, mod.parse(form, mod.newCarry).values);
    }
  }
  const { values, result } = mod.parse(form, previous ? mod.carryOf(previous) : mod.newCarry);
  if (!result.ok) return { status: 'invalid', values, fieldErrors: result.fieldErrors };

  let saved: A;
  try {
    if (id) {
      const version = versionSchema.safeParse(form.get('version'));
      if (!version.success) return { status: 'error', values, message: INVALID };
      saved = await store.update(accessToken, id, result.input, version.data);
    } else {
      saved = await store.create(accessToken, result.input);
    }
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.code === 'version_conflict' && id) {
      const latest = await store.get(accessToken, id).catch(() => undefined);
      return saveErrorState(mod, e, values, latest);
    }
    return saveErrorState(mod, e, values);
  }

  revalidateAll(await mod.publicPaths(saved, previous, accessToken), mod.listPath);
  await setFlash(id ? 'saved' : 'created');
  redirect(`${mod.listPath}/${saved.id}`);
}

/** Publish, unpublish or archive, with the version on screen. */
export async function runStatusChange<V, I, A extends { id: string; version: number }, C>(
  mod: ContentModule<V, I, A, C>,
  form: FormData,
): Promise<ContentStatusState> {
  await assertSameOrigin();
  const input = statusInput.safeParse({
    id: form.get('id'),
    version: form.get('version'),
    action: form.get('action'),
  });
  if (!input.success) return { status: 'error', message: INVALID, at: Date.now() };
  const { id, version, action } = input.data;
  const { accessToken } = await requireSuperadmin(`${mod.listPath}/${id}`);
  let saved: A;
  try {
    saved = await mod.store().transition(accessToken, id, action, version);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    return { status: 'error', message: statusErrorMessage(e, mod.messages), at: Date.now() };
  }
  revalidateAll(await mod.publicPaths(saved, null, accessToken), mod.listPath);
  await setFlash(
    action === 'publish' ? 'published' : action === 'unpublish' ? 'unpublished' : 'archived',
  );
  redirect(`${mod.listPath}/${id}`);
}

/** Delete: never published, nothing depends on it, re-auth first (the backend decides). */
export async function runDelete<V, I, A extends { id: string; version: number }, C>(
  mod: ContentModule<V, I, A, C>,
  form: FormData,
): Promise<ContentStatusState> {
  await assertSameOrigin();
  const id = idSchema.safeParse(form.get('id'));
  if (!id.success) return { status: 'error', message: INVALID, at: Date.now() };
  const { accessToken } = await requireSuperadmin(`${mod.listPath}/${id.data}`);
  try {
    await mod.store().remove(accessToken, id.data);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    return deleteErrorState(e, mod.messages, Date.now());
  }
  revalidatePath(mod.listPath);
  await setFlash('deleted');
  redirect(mod.listPath);
}

/** Adapts a backend CRUD whose update takes `{ ...input, version }`. */
export function storeOf<A, I>(crud: {
  get(token: string, id: string): Promise<A>;
  create(token: string, input: I): Promise<A>;
  update(token: string, id: string, input: I & { version: number }): Promise<A>;
  remove(token: string, id: string): Promise<void>;
  transition(token: string, id: string, action: StatusAction, version: number): Promise<A>;
}): ContentStore<A, I> {
  return {
    get: (t, id) => crud.get(t, id),
    create: (t, input) => crud.create(t, input),
    update: (t, id, input, version) => crud.update(t, id, { ...input, version }),
    remove: (t, id) => crud.remove(t, id),
    transition: (t, id, action, version) => crud.transition(t, id, action, version),
  };
}
