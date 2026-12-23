import { z } from 'zod';

/** What a list page accepts: the sort keys (without "-") and the status values. */
export type ListSpec = {
  sorts: readonly string[];
  defaultSort: string;
  statuses?: readonly string[];
  /**
   * Extra filters by URL name, each with the values it accepts (region ids,
   * difficulties…), or 'date' for a calendar date (YYYY-MM-DD).
   */
  filters?: Readonly<Record<string, readonly string[] | 'date'>>;
};

export type ListParams = {
  q: string;
  status: string | undefined;
  /** A sort key, "-" in front for descending. */
  sort: string;
  page: number;
  pageSize: number;
  /** Only filters the spec knows, with values it accepts. */
  filters: Record<string, string>;
};

export const PAGE_SIZES = [20, 50, 100] as const;
const DEFAULT_PAGE_SIZE = 20;

type RawParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const pageSchema = z.coerce.number().int().min(1).max(10_000);
/** A real calendar date: 2026-02-30 is refused. */
const isDate = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);
const pageSizeSchema = z.coerce
  .number()
  .int()
  .refine((n) => (PAGE_SIZES as readonly number[]).includes(n));

/**
 * Reads a list's state from the URL. Anything unknown or out of range falls
 * back to the default instead of failing, so an old or edited link still
 * shows the list.
 */
export function parseListParams(raw: RawParams, spec: ListSpec): ListParams {
  const q = (first(raw.q) ?? '').trim().slice(0, 100);
  const status = first(raw.status);
  const sort = first(raw.sort) ?? '';
  const page = pageSchema.safeParse(first(raw.page));
  const pageSize = pageSizeSchema.safeParse(first(raw.pageSize));
  const filters: Record<string, string> = {};
  for (const [name, allowed] of Object.entries(spec.filters ?? {})) {
    const value = first(raw[name]);
    if (!value) continue;
    if (allowed === 'date' ? isDate(value) : allowed.includes(value)) filters[name] = value;
  }
  return {
    q,
    status: status && spec.statuses?.includes(status) ? status : undefined,
    sort: spec.sorts.includes(sort.replace(/^-/, '')) ? sort : spec.defaultSort,
    page: page.success ? page.data : 1,
    pageSize: pageSize.success ? pageSize.data : DEFAULT_PAGE_SIZE,
    filters,
  };
}

/**
 * The URL for the list after a change. A new search, filter, sort or page
 * size starts again at page 1; default values stay out of the URL.
 */
export function listHref(
  pathname: string,
  current: ListParams,
  change: Partial<ListParams>,
  spec: ListSpec,
): string {
  const resetsPage = (['q', 'status', 'sort', 'pageSize', 'filters'] as const).some(
    (k) => k in change,
  );
  const next: ListParams = { ...current, ...(resetsPage ? { page: 1 } : {}), ...change };
  const params = new URLSearchParams();
  if (next.q) params.set('q', next.q);
  if (next.status) params.set('status', next.status);
  for (const name of Object.keys(spec.filters ?? {})) {
    const value = next.filters[name];
    if (value) params.set(name, value);
  }
  if (next.sort !== spec.defaultSort) params.set('sort', next.sort);
  if (next.pageSize !== DEFAULT_PAGE_SIZE) params.set('pageSize', String(next.pageSize));
  if (next.page > 1) params.set('page', String(next.page));
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}
