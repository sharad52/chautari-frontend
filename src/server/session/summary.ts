import 'server-only';
import { cookies } from 'next/headers';
import { getApi, isBackendError } from '@/server/api';
import { serverEnv } from '@/server/env';
import type { Visitor } from '@/lib/schemas';
import { callContext } from './context';
import { clearSession, readSession, writeSession } from './cookies';
import { isAuthRejection } from './visitor';

/** What the header island may know about the visitor. No email, no id, no tokens. */
export type SessionSummary =
  | { signedIn: false; showAdminLink: boolean }
  | { signedIn: true; displayName: string; initials: string; showAdminLink: boolean };

function describe(visitor: Visitor) {
  const words = visitor.fullName.trim().split(/\s+/).filter(Boolean);
  const first = words[0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1] ?? '') : '';
  const initials = (first.charAt(0) + last.charAt(0)).toLocaleUpperCase('en') || '?';
  return { displayName: first || '?', initials };
}

/**
 * Backs GET /api/session. Reads the visitor cookies and, when the access
 * token has expired, rotates the refresh token here (a Route Handler may set
 * cookies). A refused refresh clears the cookies; an outage keeps them and
 * answers signed out for now.
 */
export async function sessionSummary(): Promise<SessionSummary> {
  const env = serverEnv();
  const showAdminLink = env.showAdminLoginLink;
  const signedOut: SessionSummary = { signedIn: false, showAdminLink };
  const jar = await cookies();
  const { access, refresh } = readSession(jar, 'visitor', env);
  if (!access && !refresh) return signedOut;

  const api = getApi();
  const ctx = await callContext();
  const signedIn = (visitor: Visitor): SessionSummary =>
    visitor.status === 'active'
      ? { signedIn: true, showAdminLink, ...describe(visitor) }
      : signedOut;

  try {
    if (access) {
      try {
        return signedIn(await api.auth.me(access, ctx));
      } catch (e) {
        if (!isAuthRejection(e) || !refresh) throw e;
      }
    }
    if (!refresh) return signedOut;
    const pair = await api.auth.refresh(refresh, ctx);
    writeSession(jar, 'visitor', pair, new Date(), env);
    return signedIn(await api.auth.me(pair.accessToken, ctx));
  } catch (e) {
    if (isAuthRejection(e)) {
      clearSession(jar, 'visitor', env);
      return signedOut;
    }
    if (isBackendError(e)) return signedOut;
    throw e;
  }
}
