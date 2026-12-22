import 'server-only';
import type { FieldError, ProblemCode } from '@/lib/schemas';

/**
 * Marks BackendErrors across bundles. Next.js bundles pages and route handlers
 * separately, and getApi() is shared through globalThis, so an error may come
 * from another copy of this class and fail `instanceof`.
 */
const BRAND = Symbol.for('hst.BackendError');

/**
 * The one error type the API layer throws. Messages are generic: they never
 * hold tokens, personal data or response bodies, so logging one is safe.
 */
export class BackendError extends Error {
  readonly status: number;
  readonly code: ProblemCode;
  readonly fields?: FieldError[];
  readonly retryAfter?: number;
  readonly captchaRequired?: boolean;
  /** On 409 version_conflict: the item as it is now. */
  readonly current?: unknown;
  readonly requestId?: string;

  constructor(
    status: number,
    code: ProblemCode,
    extra: {
      fields?: FieldError[];
      retryAfter?: number;
      captchaRequired?: boolean;
      current?: unknown;
      requestId?: string;
    } = {},
  ) {
    super(`Backend ${status} ${code}`);
    this.name = 'BackendError';
    Object.defineProperty(this, BRAND, { value: true });
    this.status = status;
    this.code = code;
    if (extra.fields) this.fields = extra.fields;
    if (extra.retryAfter !== undefined) this.retryAfter = extra.retryAfter;
    if (extra.captchaRequired !== undefined) this.captchaRequired = extra.captchaRequired;
    if (extra.current !== undefined) this.current = extra.current;
    if (extra.requestId) this.requestId = extra.requestId;
  }
}

/** Use this, never `instanceof BackendError` (see BRAND). */
export const isBackendError = (e: unknown): e is BackendError =>
  e instanceof Error && (e as Error & { [BRAND]?: unknown })[BRAND] === true;

/** A Problem code for a response that did not carry one. */
export function codeForStatus(status: number): ProblemCode {
  switch (status) {
    case 401:
      return 'unauthorized';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 409:
      return 'version_conflict';
    case 413:
      return 'payload_too_large';
    case 422:
      return 'validation';
    case 429:
      return 'rate_limited';
    default:
      return 'server';
  }
}
