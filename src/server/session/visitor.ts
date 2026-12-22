import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { safeReturnTo } from '@/lib/return-to';
import type { Visitor } from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { serverEnv } from '@/server/env';
import { callContext } from './context';
import { readSession } from './cookies';

export interface VisitorSessionInfo {
  visitor: Visitor;
  /** Server-only: never pass it to a client component. */
  accessToken: string;
}

/** True for backend answers that mean "this token is no good": treat as signed out. */
export const isAuthRejection = (e: unknown) =>
  isBackendError(e) && (e.status === 401 || e.status === 403);

/**
 * The signed-in visitor, checked with the backend, or null. Outages throw:
 * they are errors, not a reason to sign someone out. Memoised per render.
 */
export const getVisitorSession = cache(async (): Promise<VisitorSessionInfo | null> => {
  const { access } = readSession(await cookies(), 'visitor', serverEnv());
  if (!access) return null;
  try {
    const visitor = await getApi().auth.me(access, await callContext());
    return visitor.status === 'active' ? { visitor, accessToken: access } : null;
  } catch (e) {
    if (isAuthRejection(e)) return null;
    throw e;
  }
});

/**
 * For pages and Server Functions that need a visitor. Redirects to the
 * refresh handler when a refresh token may still work, else to login.
 */
export async function requireVisitor(returnTo: string): Promise<VisitorSessionInfo> {
  const session = await getVisitorSession();
  if (session) return session;
  const target = encodeURIComponent(safeReturnTo(returnTo, '/account'));
  const { refresh } = readSession(await cookies(), 'visitor', serverEnv());
  redirect(refresh ? `/auth/refresh?returnTo=${target}` : `/login?returnTo=${target}`);
}

/** For Route Handlers: a result instead of a redirect. */
export async function authenticateVisitor(): Promise<
  { ok: true; session: VisitorSessionInfo } | { ok: false; status: 401 }
> {
  const session = await getVisitorSession();
  return session ? { ok: true, session } : { ok: false, status: 401 };
}
