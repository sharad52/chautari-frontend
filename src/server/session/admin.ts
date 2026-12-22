import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { safeReturnTo } from '@/lib/return-to';
import type { AdminMe } from '@/lib/schemas';
import { getApi } from '@/server/api';
import { serverEnv } from '@/server/env';
import { callContext } from './context';
import { readSession } from './cookies';
import { isAuthRejection } from './visitor';

export interface AdminSessionInfo {
  admin: AdminMe;
  /** Server-only: never pass it to a client component. */
  accessToken: string;
  /** When the backend confirmed the session (ms), so the client can correct for clock skew. */
  checkedAt: number;
}

/** A session counts only for an active superadmin who has finished MFA enrolment. */
export const isFullAdmin = (admin: AdminMe) =>
  admin.role === 'superadmin' && admin.status === 'active' && admin.mfaEnrolled;

/**
 * The signed-in superadmin, checked with the backend on every request, or
 * null. Only the admin access cookie counts: a pending MFA step or a visitor
 * session never does. Memoised per render; outages throw.
 */
export const getAdminSession = cache(async (): Promise<AdminSessionInfo | null> => {
  const { access } = readSession(await cookies(), 'admin', serverEnv());
  if (!access) return null;
  try {
    const admin = await getApi().adminAuth.me(access, await callContext());
    if (!isFullAdmin(admin)) return null;
    return { admin, accessToken: access, checkedAt: Date.now() };
  } catch (e) {
    if (isAuthRejection(e)) return null;
    throw e;
  }
});

/**
 * For every admin page, layout and Server Function. Checking in a layout
 * alone is not enough: actions can be called directly, so they call this too.
 */
export async function requireSuperadmin(returnTo: string): Promise<AdminSessionInfo> {
  const session = await getAdminSession();
  if (session) return session;
  const target = encodeURIComponent(safeReturnTo(returnTo, '/admin', { within: '/admin' }));
  const { refresh } = readSession(await cookies(), 'admin', serverEnv());
  redirect(refresh ? `/admin/auth/refresh?returnTo=${target}` : `/admin/login?returnTo=${target}`);
}

/** For admin Route Handlers: a result instead of a redirect. */
export async function authenticateSuperadmin(): Promise<
  { ok: true; session: AdminSessionInfo } | { ok: false; status: 401 }
> {
  const session = await getAdminSession();
  return session ? { ok: true, session } : { ok: false, status: 401 };
}
