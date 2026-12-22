import 'server-only';
import type { TokenPair } from '@/lib/schemas';
import { cookieNames } from './names';

/**
 * Session cookies. Backend tokens live only here: httpOnly, Path=/, no Domain,
 * `__Host-` prefixed and Secure in production. Visitor cookies are SameSite=Lax
 * so a visitor returning from the payment provider stays signed in; admin
 * cookies are SameSite=Strict. Set them only in Server Functions and Route
 * Handlers (`await cookies()`); Server Components can only read them.
 */

export type SessionKind = 'visitor' | 'admin';
type CookieKind = SessionKind | 'mfa';

export interface CookieOptions {
  httpOnly: true;
  secure: boolean;
  path: '/';
  sameSite: 'lax' | 'strict';
  maxAge: number;
}

/** The subset of Next.js's cookie store these helpers use. */
export interface CookieJar {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string, options: CookieOptions): void;
  delete(name: string): void;
}

/** What Server Components get from `await cookies()`: reading only. */
export type ReadableCookies = Pick<CookieJar, 'get'>;

export interface CookieEnv {
  isProduction: boolean;
  siteUrl: string;
}

export { cookieNames };

export function cookieOptions(
  kind: CookieKind,
  maxAgeSeconds: number,
  env: CookieEnv,
): CookieOptions {
  return {
    httpOnly: true,
    // Browsers keep Secure cookies on http://localhost too, but not on other
    // http hosts; in development follow the site URL.
    secure: env.isProduction || env.siteUrl.startsWith('https:'),
    path: '/',
    sameSite: kind === 'visitor' ? 'lax' : 'strict',
    maxAge: Math.max(0, Math.floor(maxAgeSeconds)),
  };
}

const secondsUntil = (iso: string, now: Date) => (Date.parse(iso) - now.getTime()) / 1000;
const present = (c: { value: string } | undefined) => (c && c.value !== '' ? c.value : undefined);

export function writeSession(
  jar: CookieJar,
  kind: SessionKind,
  tokens: TokenPair,
  now: Date,
  env: CookieEnv,
): void {
  const names = cookieNames(env.isProduction)[kind];
  jar.set(
    names.access,
    tokens.accessToken,
    cookieOptions(kind, secondsUntil(tokens.accessTokenExpiresAt, now), env),
  );
  jar.set(
    names.refresh,
    tokens.refreshToken,
    cookieOptions(kind, secondsUntil(tokens.refreshTokenExpiresAt, now), env),
  );
}

export function readSession(
  jar: ReadableCookies,
  kind: SessionKind,
  env: Pick<CookieEnv, 'isProduction'>,
): { access?: string; refresh?: string } {
  const names = cookieNames(env.isProduction)[kind];
  const access = present(jar.get(names.access));
  const refresh = present(jar.get(names.refresh));
  return { ...(access ? { access } : {}), ...(refresh ? { refresh } : {}) };
}

/**
 * Removes a cookie by setting it again, empty and already expired, with the
 * attributes it was set with. Browsers ignore a deletion of a __Host- cookie
 * that lacks Secure and Path=/, which a plain delete would send.
 */
function expire(jar: CookieJar, name: string, kind: CookieKind, env: CookieEnv): void {
  jar.set(name, '', cookieOptions(kind, 0, env));
}

export function clearSession(jar: CookieJar, kind: SessionKind, env: CookieEnv): void {
  const names = cookieNames(env.isProduction)[kind];
  expire(jar, names.access, kind, env);
  expire(jar, names.refresh, kind, env);
  if (kind === 'admin') expire(jar, cookieNames(env.isProduction).admin.mfa, 'mfa', env);
}

/** The token between the password step and the TOTP step of admin login. */
export function writeMfaPending(
  jar: CookieJar,
  mfaToken: string,
  expiresAt: string,
  now: Date,
  env: CookieEnv,
): void {
  jar.set(
    cookieNames(env.isProduction).admin.mfa,
    mfaToken,
    cookieOptions('mfa', secondsUntil(expiresAt, now), env),
  );
}

export function readMfaPending(
  jar: ReadableCookies,
  env: Pick<CookieEnv, 'isProduction'>,
): string | undefined {
  return present(jar.get(cookieNames(env.isProduction).admin.mfa));
}

export function clearMfaPending(jar: CookieJar, env: CookieEnv): void {
  expire(jar, cookieNames(env.isProduction).admin.mfa, 'mfa', env);
}
