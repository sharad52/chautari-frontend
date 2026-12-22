import 'server-only';
import { getDictionary } from '@/i18n';
import {
  changedRouteFields,
  emptyRouteForm,
  NEW_ROUTE_CARRY,
  parseRouteForm,
  toRouteFormValues,
  type RouteCarry,
  type RouteFormValues,
} from '@/lib/admin/route-form';
import type { ContentFormState } from '@/lib/admin/content-state';
import { parseListParams, type ListParams, type ListSpec } from '@/lib/list-params';
import {
  adminRouteSchema,
  type AdminRoute,
  type ContentStatus,
  type PageMeta,
  type RouteInput,
} from '@/lib/schemas';
import { getApi } from '@/server/api';
import { storeOf, type ContentModule } from './content-actions';
import { loadDestinationOptions, type Option } from './editor-data';

type RawParams = Record<string, string | string[] | undefined>;
const l = getDictionary('en').admin.routes;

export type RouteFormState = ContentFormState<RouteFormValues>;

export function routeListSpec(destinationIds: readonly string[]): ListSpec {
  return {
    sorts: ['name', 'updatedAt'],
    defaultSort: 'name',
    statuses: ['draft', 'published', 'archived'],
    filters: { destination: destinationIds },
  };
}

export type RouteRow = {
  id: string;
  name: string;
  destinationName: string;
  days: number;
  status: ContentStatus;
  updatedAt: string;
};

/** GET /admin/routes with the list's state from the URL. */
export async function loadRouteList(
  token: string,
  raw: RawParams,
): Promise<{
  spec: ListSpec;
  params: ListParams;
  destinations: Option[];
  page: PageMeta & { items: RouteRow[] };
}> {
  const destinations = await loadDestinationOptions(token);
  const spec = routeListSpec(destinations.map((d) => d.id));
  const params = parseListParams(raw, spec);
  const names = new Map(destinations.map((d) => [d.id, d.name]));
  const result = await getApi().admin.routes.list(token, {
    page: params.page,
    pageSize: params.pageSize,
    sort: params.sort,
    ...(params.q ? { q: params.q } : {}),
    ...(params.status ? { status: params.status as ContentStatus } : {}),
    filters: { destinationId: params.filters.destination },
  });
  return {
    spec,
    params,
    destinations,
    page: {
      ...result,
      items: result.items.map((r) => ({
        id: r.id,
        name: r.name,
        destinationName: names.get(r.destinationId) ?? '',
        days: r.durationDays,
        status: r.status,
        updatedAt: r.updatedAt,
      })),
    },
  };
}

export type RouteMeta = {
  id: string;
  name: string;
  status: ContentStatus;
  version: number;
  updatedAt: string;
  /** Never published. The backend still refuses while something uses it. */
  isDeletable: boolean;
};

export async function loadRoute(
  token: string,
  id: string,
): Promise<{ meta: RouteMeta; values: RouteFormValues }> {
  const r = await getApi().admin.routes.get(token, id);
  return {
    meta: {
      id: r.id,
      name: r.name,
      status: r.status,
      version: r.version,
      updatedAt: r.updatedAt,
      isDeletable: r.publishedAt == null,
    },
    values: toRouteFormValues(r),
  };
}

/** A route shows on its destination's page and on the packages that follow it. */
async function routePublicPaths(saved: AdminRoute, previous: AdminRoute | null, token: string) {
  const api = getApi().admin;
  const destinationIds = [
    ...new Set([saved.destinationId, previous?.destinationId ?? saved.destinationId]),
  ];
  const paths = ['/packages'];
  for (const destinationId of destinationIds) {
    const [destination, packages] = await Promise.all([
      api.destinations.get(token, destinationId).catch(() => null),
      api.packages.list(token, { pageSize: 100, filters: { destinationId } }),
    ]);
    if (destination) paths.push(`/destinations/${destination.slug}`);
    for (const p of packages.items) if (p.routeId === saved.id) paths.push(`/packages/${p.slug}`);
  }
  return paths;
}

export const routeModule: ContentModule<RouteFormValues, RouteInput, AdminRoute, RouteCarry> = {
  listPath: '/admin/routes',
  store: () => storeOf(getApi().admin.routes),
  parse: parseRouteForm,
  carryOf: () => NEW_ROUTE_CARRY,
  newCarry: NEW_ROUTE_CARRY,
  emptyValues: emptyRouteForm,
  toFormValues: toRouteFormValues,
  changed: changedRouteFields,
  parseStored: (raw) => adminRouteSchema.safeParse(raw).data ?? null,
  publicPaths: routePublicPaths,
  messages: { ...l.errors, conflictTitle: l.conflict.title },
};
