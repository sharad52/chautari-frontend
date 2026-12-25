/**
 * Security headers and the CSP. Pure, with no `server-only` and no `@/`
 * imports, because Proxy and next.config.ts both load it.
 *
 * CSP (docs/architecture/auth-and-admin.md §11, option A):
 * - Signed-in and auth areas render per request, so they get a nonce CSP
 *   with 'strict-dynamic' and no inline scripts. Pages there must be dynamic
 *   (they read cookies; otherwise call `await connection()`), or their
 *   scripts, which carry no nonce, are blocked.
 * - Public pages stay static and cached, so they cannot carry a per-request
 *   nonce: they get the same policy with 'unsafe-inline' for scripts.
 * - style-src keeps 'unsafe-inline' everywhere: React renders style
 *   attributes, which nonces cannot cover.
 */

export interface CspOptions {
  nonce?: string;
  isDev: boolean;
  /** Extra image origins, e.g. the map tiles. */
  imgSources: string[];
  /** upgrade-insecure-requests: only when the site itself is https. */
  upgrade: boolean;
  /**
   * Extra form-action origins: the payment provider's checkout, on booking
   * pages only. Without JavaScript the Pay form's redirect to the provider is
   * checked against form-action.
   */
  formSources?: string[];
}

export function buildCsp({
  nonce,
  isDev,
  imgSources,
  upgrade,
  formSources = [],
}: CspOptions): string {
  const script = nonce
    ? ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"]
    : ["'self'", "'unsafe-inline'"];
  if (isDev) script.push("'unsafe-eval'");
  const directives = [
    "default-src 'self'",
    `script-src ${script.join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${["'self'", 'data:', 'blob:', ...imgSources].join(' ')}`,
    "font-src 'self'",
    // Only the no-cookie YouTube player may be framed (header videos).
    'frame-src https://www.youtube-nocookie.com',
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    `form-action ${["'self'", ...formSources].join(' ')}`,
    "frame-ancestors 'none'",
    ...(upgrade ? ['upgrade-insecure-requests'] : []),
  ];
  return directives.join('; ');
}

/** A CSP source for a map tile URL template, or null. `{s}` subdomains become `*`. */
export function imageSource(template: string): string | null {
  try {
    const url = new URL(template.replace('{s}', 'subdomain'));
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.host.startsWith('subdomain.')
      ? `*.${url.host.slice('subdomain.'.length)}`
      : url.host;
    if (!/^[A-Za-z0-9*.:-]+$/.test(host)) return null;
    return `${url.protocol}//${host}`;
  } catch {
    return null;
  }
}

export function staticHeaders(isProduction: boolean): Array<{ key: string; value: string }> {
  return [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
    ...(isProduction
      ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]
      : []),
  ];
}

/**
 * CSP sources for the payment checkout hosts (PAYMENT_CHECKOUT_HOSTS, a comma
 * list of host names). Anything that is not a plain host name is dropped.
 */
export function checkoutSources(hosts: string | undefined): string[] {
  return (hosts ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter((h) => /^[a-z0-9.-]+(:\d+)?$/.test(h) && h.includes('.'))
    .map((h) => `https://${h}`);
}

const isUnder = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

const DYNAMIC_AREAS = [
  '/admin',
  '/account',
  '/booking',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/mock-checkout',
  '/payments',
];
const VISITOR_AREAS = ['/account', '/booking'];
const ADMIN_PUBLIC = ['/admin/login', '/admin/auth'];
/** Pages opened from emailed links whose fragment holds a token. */
const TOKEN_PAGES = ['/verify-email', '/reset-password'];

export const isDynamicArea = (pathname: string) => DYNAMIC_AREAS.some((p) => isUnder(pathname, p));

export interface ProxyDecision {
  /** Optimistic redirect when the needed cookies are missing. Never the only check. */
  redirect?: string;
  /** Nonce CSP. */
  dynamic: boolean;
  /** noindex and no-store. */
  admin: boolean;
  /** Referrer-Policy: no-referrer. */
  noReferrer: boolean;
  /** form-action also allows the payment checkout hosts. */
  checkout: boolean;
}

/**
 * What Proxy does for a path, given which session cookies are present (not
 * whether they are valid: pages and actions check that with the backend).
 */
export function proxyDecision(
  pathname: string,
  search: string,
  present: { visitor: boolean; admin: boolean },
): ProxyDecision {
  const admin = isUnder(pathname, '/admin');
  const decision: ProxyDecision = {
    admin,
    dynamic: isDynamicArea(pathname),
    noReferrer: TOKEN_PAGES.some((p) => isUnder(pathname, p)),
    checkout: isUnder(pathname, '/booking'),
  };
  const returnTo = encodeURIComponent(`${pathname}${search}`);
  if (admin && !ADMIN_PUBLIC.some((p) => isUnder(pathname, p)) && !present.admin) {
    decision.redirect = `/admin/login?returnTo=${returnTo}`;
  } else if (VISITOR_AREAS.some((p) => isUnder(pathname, p)) && !present.visitor) {
    decision.redirect = `/login?returnTo=${returnTo}`;
  }
  return decision;
}
