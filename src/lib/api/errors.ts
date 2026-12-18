export const apiErrorCodes = [
  'not_found',
  'validation',
  'sold_out',
  'not_enough_seats',
  'past_departure',
  'network',
  'server',
] as const;

export type ApiErrorCode = (typeof apiErrorCodes)[number];

/** The only error the API layer throws. The UI maps `code` to a message in src/i18n. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  /** Field-level problems for `validation`, keyed by field path. */
  readonly fields?: Record<string, string>;

  constructor(code: ApiErrorCode, message?: string, fields?: Record<string, string>) {
    super(message ?? code);
    this.name = 'ApiError';
    this.code = code;
    this.fields = fields;
  }
}

export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError;
}
