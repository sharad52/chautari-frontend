import 'server-only';
import { getDictionary } from '@/i18n';
import type { ContentFormState } from '@/lib/admin/content-state';
import {
  changedPackageFields,
  emptyPackageForm,
  NEW_PACKAGE_CARRY,
  parsePackageForm,
  toPackageFormValues,
  type PackageCarry,
  type PackageFormValues,
} from '@/lib/admin/package-form';
import { parseListParams, type ListParams, type ListSpec } from '@/lib/list-params';
import {
  adminPackageSchema,
  type AdminDeparture,
  type AdminPackage,
  type ContentStatus,
  type Money,
  type PackageInput,
  type PageMeta,
} from '@/lib/schemas';
import { getApi } from '@/server/api';
import { storeOf, type ContentModule } from './content-actions';
import { loadDestinationOptions, type Option } from './editor-data';

type RawParams = Record<string, string | string[] | undefined>;
const l = getDictionary('en').admin.packages;

export type PackageFormState = ContentFormState<PackageFormValues>;

export function packageListSpec(destinationIds: readonly string[]): ListSpec {
  return {
    sorts: ['title', 'updatedAt', 'duration'],
    defaultSort: 'title',
    statuses: ['draft', 'published', 'archived'],
    filters: { destination: destinationIds },
  };
}

export type PackageRow = {
  id: string;
  title: string;
  destinationName: string;
  durationDays: number;
  price: Money;
  nextDepartureDate: string | null;
  status: ContentStatus;
  updatedAt: string;
};

export async function loadPackageList(
  token: string,
  raw: RawParams,
): Promise<{
  spec: ListSpec;
  params: ListParams;
  destinations: Option[];
  page: PageMeta & { items: PackageRow[] };
}> {
  const destinations = await loadDestinationOptions(token);
  const spec = packageListSpec(destinations.map((d) => d.id));
  const params = parseListParams(raw, spec);
  const names = new Map(destinations.map((d) => [d.id, d.name]));
  const result = await getApi().admin.packages.list(token, {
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
      items: result.items.map((p) => ({
        id: p.id,
        title: p.title,
        destinationName: names.get(p.destinationId) ?? '',
        durationDays: p.durationDays,
        price: p.pricePerPerson,
        nextDepartureDate: p.nextDepartureDate,
        status: p.status,
        updatedAt: p.updatedAt,
      })),
    },
  };
}

/** One date of a package, as the Dates section shows it. */
export type DepartureRow = Pick<
  AdminDeparture,
  | 'id'
  | 'startDate'
  | 'seatsTotal'
  | 'seatsBooked'
  | 'seatsHeld'
  | 'seatsLeft'
  | 'status'
  | 'version'
>;

export const toDepartureRow = (d: AdminDeparture): DepartureRow => ({
  id: d.id,
  startDate: d.startDate,
  seatsTotal: d.seatsTotal,
  seatsBooked: d.seatsBooked,
  seatsHeld: d.seatsHeld,
  seatsLeft: d.seatsLeft,
  status: d.status,
  version: d.version,
});

export type PackageMeta = {
  id: string;
  title: string;
  slug: string;
  status: ContentStatus;
  version: number;
  updatedAt: string;
  /** Never published and never booked. The backend still decides. */
  isDeletable: boolean;
};

export async function loadPackage(
  token: string,
  id: string,
): Promise<{ meta: PackageMeta; values: PackageFormValues; departures: DepartureRow[] }> {
  const api = getApi().admin;
  const [p, departures] = await Promise.all([
    api.packages.get(token, id),
    api.departures.list(token, id),
  ]);
  return {
    meta: {
      id: p.id,
      title: p.title,
      slug: p.slug,
      status: p.status,
      version: p.version,
      updatedAt: p.updatedAt,
      isDeletable: p.publishedAt == null && p.bookingCount === 0,
    },
    values: toPackageFormValues(p),
    departures: departures.map(toDepartureRow),
  };
}

/** A package shows on /packages, its own page, its destination's page and the homepage. */
export async function packagePublicPaths(
  saved: Pick<AdminPackage, 'slug' | 'destinationId'>,
  previous: Pick<AdminPackage, 'slug' | 'destinationId'> | null,
  token: string,
): Promise<string[]> {
  const paths = new Set(['/', '/packages', '/guides', `/packages/${saved.slug}`]);
  if (previous) paths.add(`/packages/${previous.slug}`);
  const ids = new Set([saved.destinationId, previous?.destinationId ?? saved.destinationId]);
  const destinations = await Promise.all(
    [...ids].map((id) =>
      getApi()
        .admin.destinations.get(token, id)
        .catch(() => null),
    ),
  );
  for (const d of destinations) if (d) paths.add(`/destinations/${d.slug}`);
  return [...paths];
}

export const packageModule: ContentModule<
  PackageFormValues,
  PackageInput,
  AdminPackage,
  PackageCarry
> = {
  listPath: '/admin/packages',
  store: () => storeOf(getApi().admin.packages),
  parse: parsePackageForm,
  carryOf: (p) => ({ ogImageId: p.seo?.ogImageId ?? null }),
  newCarry: NEW_PACKAGE_CARRY,
  emptyValues: emptyPackageForm,
  toFormValues: toPackageFormValues,
  changed: changedPackageFields,
  parseStored: (raw) => adminPackageSchema.safeParse(raw).data ?? null,
  publicPaths: packagePublicPaths,
  messages: { ...l.errors, conflictTitle: l.conflict.title },
};
