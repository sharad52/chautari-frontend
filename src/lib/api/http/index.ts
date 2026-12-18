import { z } from 'zod';
import { ApiError } from '../errors';
import type { ChautariApi, DestinationQuery, GuideQuery } from '../types';
import {
  bookingSchema,
  destinationDetailSchema,
  destinationSchema,
  errorBodySchema,
  guideDetailSchema,
  guideSchema,
  packageDetailSchema,
  packageSummarySchema,
  regionSchema,
} from './schemas';

type FetchLike = typeof fetch;

export interface HttpApiOptions {
  baseUrl: string;
  fetch?: FetchLike;
}

const slugList = z.array(z.string());

/** REST client for chautari-backend. The endpoints are listed in docs/api-contract.md. */
export function createHttpApi({ baseUrl, fetch: f = fetch }: HttpApiOptions): ChautariApi {
  const base = baseUrl.replace(/\/+$/, '');

  async function request<T>(
    path: string,
    schema: z.ZodType<T>,
    init: RequestInit & { nullOn404?: boolean } = {},
  ): Promise<T | null> {
    let res: Response;
    try {
      res = await f(`${base}${path}`, {
        ...init,
        headers: {
          Accept: 'application/json',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
      });
    } catch {
      throw new ApiError('network', 'Could not reach the server');
    }

    if (res.status === 404 && init.nullOn404) return null;
    if (!res.ok) throw await toApiError(res);

    let body: unknown;
    try {
      body = await res.json();
    } catch {
      throw new ApiError('server', 'The server sent a response that is not JSON');
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new ApiError('server', 'The server sent an unexpected response');
    return parsed.data;
  }

  async function must<T>(p: Promise<T | null>): Promise<T> {
    const v = await p;
    if (v === null) throw new ApiError('not_found');
    return v;
  }

  return {
    listRegions: () => must(request('/regions', z.array(regionSchema))),
    listDestinations: (q) =>
      must(request(`/destinations${destinationQueryString(q)}`, z.array(destinationSchema))),
    getDestination: (slug) =>
      request(`/destinations/${encodeURIComponent(slug)}`, destinationDetailSchema, {
        nullOn404: true,
      }),
    listDestinationSlugs: () => must(request('/destinations/slugs', slugList)),
    getPackage: (slug) =>
      request(`/packages/${encodeURIComponent(slug)}`, packageDetailSchema, { nullOn404: true }),
    listPackages: () => must(request('/packages', z.array(packageSummarySchema))),
    listPackageSlugs: () => must(request('/packages/slugs', slugList)),
    listGuides: (q) => must(request(`/guides${guideQueryString(q)}`, z.array(guideSchema))),
    getGuide: (slug) =>
      request(`/guides/${encodeURIComponent(slug)}`, guideDetailSchema, { nullOn404: true }),
    listGuideSlugs: () => must(request('/guides/slugs', slugList)),
    createBooking: (input) =>
      must(request('/bookings', bookingSchema, { method: 'POST', body: JSON.stringify(input) })),
    // POST with a JSON body, so the email never appears in a URL or access log.
    lookupBooking: (input) =>
      request('/bookings/lookup', bookingSchema, {
        method: 'POST',
        body: JSON.stringify(input),
        nullOn404: true,
      }),
  };
}

export function destinationQueryString(q: DestinationQuery = {}): string {
  const p = new URLSearchParams();
  if (q.region) p.set('region', q.region);
  if (q.difficulty) p.set('difficulty', q.difficulty);
  if (q.minDays !== undefined) p.set('minDays', String(q.minDays));
  if (q.maxDays !== undefined) p.set('maxDays', String(q.maxDays));
  if (q.budgetMax) {
    p.set('budgetMax', String(q.budgetMax.amount));
    p.set('currency', q.budgetMax.currency);
  }
  if (q.q) p.set('q', q.q);
  if (q.sort) p.set('sort', q.sort);
  const s = p.toString();
  return s ? `?${s}` : '';
}

function guideQueryString(q: GuideQuery = {}): string {
  const p = new URLSearchParams();
  if (q.destination) p.set('destination', q.destination);
  if (q.language) p.set('language', q.language);
  const s = p.toString();
  return s ? `?${s}` : '';
}

const conflictCodes = new Set(['sold_out', 'not_enough_seats', 'past_departure']);

async function toApiError(res: Response): Promise<ApiError> {
  let body: z.infer<typeof errorBodySchema> | null = null;
  try {
    const parsed = errorBodySchema.safeParse(await res.json());
    body = parsed.success ? parsed.data : null;
  } catch {
    body = null;
  }
  if (res.status === 404) return new ApiError('not_found', body?.message);
  if (res.status === 400 || res.status === 422) {
    return new ApiError('validation', body?.message, body?.fields);
  }
  if (res.status === 409 && body && conflictCodes.has(body.code)) {
    return new ApiError(
      body.code as 'sold_out' | 'not_enough_seats' | 'past_departure',
      body.message,
    );
  }
  return new ApiError('server', body?.message ?? `HTTP ${res.status}`);
}
