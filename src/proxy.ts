import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/lib/env';
import { buildCsp, checkoutSources, imageSource, proxyDecision } from '@/server/security/headers';
import { cookieNames } from '@/server/session/names';

/**
 * Proxy (this Next.js version's name for Middleware). It only:
 * - sets the CSP: a per-request nonce in the signed-in and auth areas, the
 *   static policy elsewhere (see src/server/security/headers.ts);
 * - marks /admin noindex and no-store;
 * - redirects early when the needed session cookie is missing.
 * It never decides who may see what: every page, Server Function and Route
 * Handler checks the session and role with the backend itself.
 */

const isProduction = process.env.NODE_ENV === 'production';
const isDev = process.env.NODE_ENV === 'development';
const names = cookieNames(isProduction);
const imgSources = [
  imageSource(env.mapTileUrl),
  // Not secret: the public address of the photos (see also next.config.ts).
  imageSource(process.env.MEDIA_URL ?? ''),
].filter((s): s is string => s !== null);
const upgrade = env.siteUrl.startsWith('https:');
// Not secret: the hosts the Pay form may redirect to (checked again in src/server/booking/payment.ts).
const checkoutHosts = checkoutSources(process.env.PAYMENT_CHECKOUT_HOSTS);

const ADMIN_HEADERS: Array<[string, string]> = [
  ['X-Robots-Tag', 'noindex, nofollow'],
  ['Cache-Control', 'no-store, private'],
];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const has = (name: string) => Boolean(request.cookies.get(name)?.value);
  const decision = proxyDecision(pathname, search, {
    visitor: has(names.visitor.access) || has(names.visitor.refresh),
    admin: has(names.admin.access) || has(names.admin.refresh),
  });

  if (decision.redirect) {
    const response = NextResponse.redirect(new URL(decision.redirect, request.nextUrl.origin));
    if (decision.admin) ADMIN_HEADERS.forEach(([k, v]) => response.headers.set(k, v));
    return response;
  }

  const nonce = decision.dynamic ? btoa(crypto.randomUUID()) : undefined;
  const csp = buildCsp({
    nonce,
    isDev,
    imgSources,
    upgrade,
    formSources: decision.checkout ? checkoutHosts : [],
  });
  const requestHeaders = new Headers(request.headers);
  // Always overwritten here, so a page can trust it as this request's path.
  requestHeaders.set('x-hst-path', `${pathname}${search}`);
  if (nonce) {
    // Next.js reads the nonce from the request's CSP header while rendering.
    requestHeaders.set('x-nonce', nonce);
    requestHeaders.set('content-security-policy', csp);
  }
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  if (decision.admin) ADMIN_HEADERS.forEach(([k, v]) => response.headers.set(k, v));
  if (decision.noReferrer) response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
}

export const config = {
  matcher: [
    {
      // Pages and handlers; not build assets, images or files with an extension.
      source:
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|avif|ico|txt|xml|css|js|map|woff2?)$).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
