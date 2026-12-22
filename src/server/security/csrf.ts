import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { headers } from 'next/headers';
import { serverEnv } from '@/server/env';

/**
 * CSRF protection for every state-changing request.
 *
 * - Server Actions: `await assertSameOrigin()` first. Next.js compares Origin
 *   with Host itself, but lets requests with no Origin through; we do not.
 * - Custom Route Handlers (uploads, anything not a Server Action):
 *   `assertCsrf(request, binding)` checks Origin and an `X-CSRF-Token` header
 *   made by `createCsrfToken` and bound to the session cookie.
 */

export class CsrfError extends Error {
  readonly status = 403;
  constructor(message = 'Request blocked: it did not come from this site') {
    super(message);
    this.name = 'CsrfError';
  }
}

export const CSRF_HEADER = 'x-csrf-token';
const NONCE_BYTES = 16;
const MAX_TOKEN_LENGTH = 200;

/** True only when the Origin header is exactly this site's origin. */
export function isSameOrigin(requestHeaders: Headers, siteUrl: string): boolean {
  const origin = requestHeaders.get('origin');
  if (!origin || origin === 'null') return false;
  try {
    return origin === new URL(siteUrl).origin;
  } catch {
    return false;
  }
}

/** For Server Actions that change anything. Throws CsrfError. */
export async function assertSameOrigin(): Promise<void> {
  if (!isSameOrigin(await headers(), serverEnv().siteUrl)) throw new CsrfError();
}

/** What a token is bound to: a hash of the session cookie, or 'anon'. */
export function csrfBinding(sessionCookieValue: string | undefined): string {
  if (!sessionCookieValue) return 'anon';
  return createHash('sha256').update(sessionCookieValue).digest('base64url');
}

const mac = (binding: string, nonce: string, secret: string) =>
  createHmac('sha256', secret).update(`csrf:v1:${binding}:${nonce}`).digest('base64url');

/** `nonce.mac`, both base64url. Give it to the page; it comes back in X-CSRF-Token. */
export function createCsrfToken(
  binding: string,
  secret: string,
  random: (n: number) => Buffer = randomBytes,
): string {
  const nonce = random(NONCE_BYTES).toString('base64url');
  return `${nonce}.${mac(binding, nonce, secret)}`;
}

export function verifyCsrfToken(token: unknown, binding: string, secret: string): boolean {
  if (typeof token !== 'string' || token.length > MAX_TOKEN_LENGTH) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [nonce, given] = parts as [string, string];
  if (!/^[A-Za-z0-9_-]{22}$/.test(nonce) || !/^[A-Za-z0-9_-]{43}$/.test(given)) return false;
  const expected = Buffer.from(mac(binding, nonce, secret));
  const actual = Buffer.from(given);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** For custom Route Handlers that change anything. Throws CsrfError. */
export function assertCsrf(request: Request, binding: string): void {
  const env = serverEnv();
  if (!isSameOrigin(request.headers, env.siteUrl)) throw new CsrfError();
  if (!verifyCsrfToken(request.headers.get(CSRF_HEADER), binding, env.csrfSecret)) {
    throw new CsrfError();
  }
}
