import 'server-only';
import type { z } from 'zod';
import { problemSchema } from '@/lib/schemas';
import { BackendError, codeForStatus, isBackendError } from '../errors';
import type { CallContext } from '../types';

export type FetchImpl = (input: string, init: RequestInit) => Promise<Response>;

export interface HttpClientOptions {
  /** e.g. https://backend.internal/api/v1, no trailing slash. */
  baseUrl: string;
  /** Proves to the backend that the call comes from this server. */
  bffKey: string;
  fetchImpl?: FetchImpl;
  timeoutMs?: number;
  /**
   * Who is calling, for calls that do not pass it themselves (admin content,
   * media, bookings): the backend's audit log and rate limits need the IP,
   * browser and request id. Public reads never carry it.
   */
  defaultContext?: () => Promise<CallContext | undefined>;
}

export type Query = Record<string, string | number | boolean | undefined>;

export interface RequestSpec {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  token?: string;
  body?: unknown;
  /** Multipart body (uploads); fetch sets the content type with its boundary. */
  form?: FormData;
  query?: Query;
  ctx?: CallContext;
  /** Bookings and payments: the same key and body give the same result. */
  idempotencyKey?: string;
}

const segment = (value: string) => encodeURIComponent(value);

/** Joins path parts, encoding each dynamic part. */
export const path = (strings: TemplateStringsArray, ...parts: string[]) =>
  strings.reduce((acc, s, i) => acc + s + (i < parts.length ? segment(parts[i] ?? '') : ''), '');

function queryString(query: Query | undefined): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.append(key, String(value));
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

function retryAfterSeconds(header: string | null): number | undefined {
  if (!header) return undefined;
  const n = Number(header);
  if (Number.isInteger(n) && n > 0) return n;
  const date = Date.parse(header);
  if (Number.isNaN(date)) return undefined;
  return Math.max(1, Math.ceil((date - Date.now()) / 1000));
}

async function errorFrom(response: Response): Promise<BackendError> {
  const text = await response.text().catch(() => '');
  let parsed: z.infer<typeof problemSchema> | undefined;
  try {
    const result = problemSchema.safeParse(JSON.parse(text));
    if (result.success) parsed = result.data;
  } catch {
    parsed = undefined;
  }
  const retryAfter = parsed?.retryAfter ?? retryAfterSeconds(response.headers.get('retry-after'));
  return new BackendError(response.status, parsed?.code ?? codeForStatus(response.status), {
    ...(parsed?.fields ? { fields: parsed.fields } : {}),
    ...(retryAfter !== undefined ? { retryAfter } : {}),
    ...(parsed?.captchaRequired !== undefined ? { captchaRequired: parsed.captchaRequired } : {}),
    ...(parsed?.current !== undefined ? { current: parsed.current } : {}),
    ...(parsed?.requestId ? { requestId: parsed.requestId } : {}),
  });
}

export function createHttpClient(options: HttpClientOptions) {
  const fetchImpl: FetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  const timeoutMs = options.timeoutMs ?? 10_000;

  async function send(spec: RequestSpec): Promise<Response> {
    // Public content is the same for everyone, and its pages are built in advance:
    // no-store or reading the visitor's request would make `next build` fail.
    const isPublic = spec.method === 'GET' && spec.path.startsWith('/public/');
    const headers = new Headers({ accept: 'application/json', 'x-bff-key': options.bffKey });
    if (spec.token) headers.set('authorization', `Bearer ${spec.token}`);
    const ctx =
      spec.ctx ?? (isPublic ? undefined : await options.defaultContext?.().catch(() => undefined));
    if (ctx?.clientIp) headers.set('x-client-ip', ctx.clientIp);
    if (ctx?.userAgent) headers.set('x-client-user-agent', ctx.userAgent);
    if (ctx?.requestId) headers.set('x-request-id', ctx.requestId);
    if (spec.idempotencyKey) headers.set('idempotency-key', spec.idempotencyKey);
    const init: RequestInit = {
      method: spec.method,
      headers,
      ...(isPublic ? {} : { cache: 'no-store' as const }),
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    };
    if (spec.form) {
      init.body = spec.form;
    } else if (spec.body !== undefined) {
      headers.set('content-type', 'application/json');
      init.body = JSON.stringify(spec.body);
    }

    let response: Response;
    try {
      response = await fetchImpl(`${options.baseUrl}${spec.path}${queryString(spec.query)}`, init);
    } catch {
      throw new BackendError(503, 'server');
    }
    if (!response.ok) throw await errorFrom(response);
    return response;
  }

  /** A call whose 2xx body must match `schema`. */
  async function call<S extends z.ZodType>(schema: S, spec: RequestSpec): Promise<z.infer<S>> {
    const response = await send(spec);
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new BackendError(502, 'server');
    }
    const result = schema.safeParse(body);
    if (!result.success) throw new BackendError(502, 'server');
    return result.data;
  }

  /** A call with no body back (204). */
  async function callVoid(spec: RequestSpec): Promise<void> {
    const response = await send(spec);
    await response.body?.cancel();
  }

  /** Like `call`, but a 404 gives null (public reads by slug). */
  async function callOrNull<S extends z.ZodType>(
    schema: S,
    spec: RequestSpec,
  ): Promise<z.infer<S> | null> {
    try {
      return await call(schema, spec);
    } catch (e) {
      if (isBackendError(e) && e.status === 404) return null;
      throw e;
    }
  }

  return { call, callVoid, callOrNull };
}

export type HttpClient = ReturnType<typeof createHttpClient>;
