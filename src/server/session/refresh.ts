import 'server-only';
import { cookies } from 'next/headers';
import { safeReturnTo } from '@/lib/return-to';
import { getApi } from '@/server/api';
import { serverEnv } from '@/server/env';
import { callContext } from './context';
import { clearSession, readSession, writeSession, type SessionKind } from './cookies';
import { isAuthRejection } from './visitor';

const PLACES = {
  visitor: { fallback: '/account', login: '/login', within: undefined },
  admin: { fallback: '/admin', login: '/admin/login', within: '/admin' },
} as const;

function seeOther(path: string, siteUrl: string): Response {
  // Built from the configured site URL, never from the Host header.
  return new Response(null, {
    status: 303,
    headers: { location: new URL(path, siteUrl).toString(), 'cache-control': 'no-store' },
  });
}

/**
 * GET /auth/refresh and /admin/auth/refresh. Server Components cannot set
 * cookies, so a page whose access token has expired sends the browser here:
 * rotate the refresh token, write the new cookies, go back with 303. If the
 * backend refuses, clear this kind's cookies and go to its login page. Only
 * this kind's cookies are read or written; returnTo must be internal.
 */
export async function handleRefresh(request: Request, kind: SessionKind): Promise<Response> {
  const env = serverEnv();
  const place = PLACES[kind];
  const returnTo = safeReturnTo(
    new URL(request.url).searchParams.get('returnTo'),
    place.fallback,
    place.within ? { within: place.within } : {},
  );
  const toLogin = `${place.login}?returnTo=${encodeURIComponent(returnTo)}`;

  const jar = await cookies();
  const { refresh } = readSession(jar, kind, env);
  if (!refresh) {
    clearSession(jar, kind, env);
    return seeOther(toLogin, env.siteUrl);
  }

  const api = getApi();
  try {
    const ctx = await callContext();
    const pair =
      kind === 'visitor'
        ? await api.auth.refresh(refresh, ctx)
        : await api.adminAuth.refresh(refresh, ctx);
    writeSession(jar, kind, pair, new Date(), env);
    return seeOther(returnTo, env.siteUrl);
  } catch (e) {
    if (!isAuthRejection(e)) throw e;
    clearSession(jar, kind, env);
    // There was a session and it ended: the login page says so.
    return seeOther(`${toLogin}&reason=expired`, env.siteUrl);
  }
}
