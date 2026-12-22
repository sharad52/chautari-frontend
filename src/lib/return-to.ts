import { isInternalPath } from '@/lib/schemas/common';

const BASE = 'https://internal.invalid';
const MAX_LENGTH = 512;

/** Login and refresh pages: returning to them would loop. */
const AUTH_PATHS = ['/login', '/signup', '/auth', '/admin/login', '/admin/auth'];

const isUnder = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

/**
 * Where to send someone after login or refresh. Accepts only a path on this
 * site; anything else (another origin, `//host`, backslashes, encoded tricks,
 * schemes, non-strings) gives `fallback`. With `within`, the path must also be
 * that section, e.g. `/admin`. Returns the normalised path, query and hash.
 */
export function safeReturnTo(
  value: unknown,
  fallback: string,
  options: { within?: '/admin' } = {},
): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_LENGTH) {
    return fallback;
  }
  if (!isInternalPath(value)) return fallback;

  const url = new URL(value, BASE);
  if (url.origin !== BASE) return fallback;
  const result = `${url.pathname}${url.search}${url.hash}`;
  // Normalising dot segments can turn `/a/..//x` into `//x`: check again.
  if (!isInternalPath(result)) return fallback;

  const { pathname } = url;
  if (AUTH_PATHS.some((p) => isUnder(pathname, p))) return fallback;
  if (options.within && !isUnder(pathname, options.within)) return fallback;
  return result;
}
