import { z } from 'zod';

/** How the destinations list can be sorted. */
export const destinationSorts = [
  'popular',
  'price-asc',
  'price-desc',
  'days-asc',
  'days-desc',
  'name',
] as const;
export type DestinationSort = (typeof destinationSorts)[number];
import { parseMajor } from '@/lib/money';
import { difficulties, type Difficulty, type Money } from '@/types/domain';

/** The destination filters as the list reads them. */
export interface DestinationQuery {
  /** Region slug. */
  region?: string;
  difficulty?: Difficulty;
  /** Keeps destinations whose typical length overlaps this range. */
  minDays?: number;
  maxDays?: number;
  /** Matches packages in this same currency only. */
  budgetMax?: Money;
  /** Free text: name, region, summary, start and end points. */
  q?: string;
  sort?: DestinationSort;
}

/**
 * The destinations filter form, as it arrives in searchParams. Each field is
 * checked on its own: a bad value is dropped, never an error, so a hand-edited
 * URL still shows a page.
 */
const one = (v: unknown) => (Array.isArray(v) ? v[0] : v);
const text = (max: number) =>
  z.preprocess((v) => {
    const s = one(v);
    return typeof s === 'string' && s.trim() !== '' ? s.trim() : undefined;
  }, z.string().max(max).optional().catch(undefined));
const days = z.preprocess(
  (v) => (one(v) === '' ? undefined : one(v)),
  z.coerce.number().int().min(1).max(60).optional().catch(undefined),
);

export const destinationFilterSchema = z.object({
  q: text(80),
  region: z.preprocess(
    one,
    z
      .string()
      .regex(/^[a-z0-9-]{1,40}$/)
      .optional()
      .catch(undefined),
  ),
  difficulty: z.preprocess(one, z.enum(difficulties).optional().catch(undefined)),
  minDays: days,
  maxDays: days,
  budget: text(12),
  currency: z.preprocess(one, z.enum(['NPR', 'USD']).default('NPR').catch('NPR')),
  sort: z.preprocess(one, z.enum(destinationSorts).default('popular').catch('popular')),
});

export type DestinationFilters = z.infer<typeof destinationFilterSchema>;

export type SearchParamsRecord = Record<string, string | string[] | undefined>;

/** Raw searchParams → cleaned form values (for refilling the form). */
export function parseDestinationFilters(params: SearchParamsRecord): DestinationFilters {
  const f = destinationFilterSchema.parse(params);
  // A min above the max is ignored rather than producing an empty list.
  if (f.minDays && f.maxDays && f.minDays > f.maxDays) f.minDays = undefined;
  if (f.budget && !parseMajor(f.budget, f.currency)) f.budget = undefined;
  return f;
}

/** Cleaned form values → the API query. */
export function toDestinationQuery(f: DestinationFilters): DestinationQuery {
  const budgetMax = f.budget ? parseMajor(f.budget, f.currency) : null;
  return {
    q: f.q,
    region: f.region,
    difficulty: f.difficulty,
    minDays: f.minDays,
    maxDays: f.maxDays,
    budgetMax: budgetMax ?? undefined,
    sort: f.sort,
  };
}

/** How many filters the user has set (the sort is not a filter). */
export function countActiveFilters(f: DestinationFilters): number {
  return [f.q, f.region, f.difficulty, f.minDays, f.maxDays, f.budget].filter(
    (v) => v !== undefined,
  ).length;
}
