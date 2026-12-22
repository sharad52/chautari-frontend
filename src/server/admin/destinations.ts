import 'server-only';
import type { MediaOption } from '@/components/admin/ImagePicker';
import {
  toFormValues,
  type DestinationCarry,
  type DestinationFormValues,
} from '@/lib/admin/destination-form';
import { parseListParams, type ListParams, type ListSpec } from '@/lib/list-params';
import { difficulties } from '@/types/domain';
import type { AdminDestination, ContentStatus, PageMeta, Region } from '@/lib/schemas';
import { getApi } from '@/server/api';
import { toMediaOption } from './upload';

type RawParams = Record<string, string | string[] | undefined>;

/** Sorts the API offers for destinations ("-" means descending). */
export function destinationListSpec(regionIds: readonly string[]): ListSpec {
  return {
    sorts: ['updatedAt', 'name', 'popularity'],
    defaultSort: '-updatedAt',
    statuses: ['draft', 'published', 'archived'],
    filters: { region: regionIds, difficulty: difficulties },
  };
}

/** One row of the list: only what the table shows. */
export type DestinationRow = {
  id: string;
  name: string;
  slug: string;
  regionName: string;
  difficulty: AdminDestination['difficulty'];
  status: ContentStatus;
  updatedAt: string;
};

export type RegionOption = Pick<Region, 'id' | 'name'>;

async function regionsOf(token: string): Promise<RegionOption[]> {
  const settings = await getApi().admin.siteSettings.get(token);
  return [...settings.regions]
    .sort((a, b) => a.position - b.position)
    .map((r) => ({ id: r.id, name: r.name }));
}

/** GET /admin/destinations with the list's state from the URL. */
export async function loadDestinationList(
  token: string,
  raw: RawParams,
): Promise<{
  spec: ListSpec;
  params: ListParams;
  regions: RegionOption[];
  page: PageMeta & { items: DestinationRow[] };
}> {
  const regions = await regionsOf(token);
  const spec = destinationListSpec(regions.map((r) => r.id));
  const params = parseListParams(raw, spec);
  const regionName = new Map(regions.map((r) => [r.id, r.name]));
  const result = await getApi().admin.destinations.list(token, {
    page: params.page,
    pageSize: params.pageSize,
    sort: params.sort,
    ...(params.q ? { q: params.q } : {}),
    ...(params.status ? { status: params.status as ContentStatus } : {}),
    filters: { regionId: params.filters.region, difficulty: params.filters.difficulty },
  });
  return {
    spec,
    params,
    regions,
    page: {
      ...result,
      items: result.items.map((d) => ({
        id: d.id,
        name: d.name,
        slug: d.slug,
        regionName: regionName.get(d.regionId) ?? '',
        difficulty: d.difficulty,
        status: d.status,
        updatedAt: d.updatedAt,
      })),
    },
  };
}

/** What the edit screen needs about the stored item, besides the form values. */
export type DestinationMeta = {
  id: string;
  slug: string;
  name: string;
  status: ContentStatus;
  version: number;
  updatedAt: string;
  /** Never published and nothing depends on it: delete is possible. */
  isDeletable: boolean;
};

export const metaOf = (d: AdminDestination): DestinationMeta => ({
  id: d.id,
  slug: d.slug,
  name: d.name,
  status: d.status,
  version: d.version,
  updatedAt: d.updatedAt,
  isDeletable: d.publishedAt === null && d.packageCount === 0 && d.bookingCount === 0,
});

export const carryOf = (d: AdminDestination): DestinationCarry => ({
  referenceRouteId: d.referenceRouteId,
  popularity: d.popularity,
  ogImageId: d.seo.ogImageId,
});

export type DestinationEditorData = {
  regions: RegionOption[];
  media: MediaOption[];
};

/** Regions and the image library for the form. */
export async function loadEditorData(token: string): Promise<DestinationEditorData> {
  const [regions, media] = await Promise.all([
    regionsOf(token),
    getApi().admin.media.list(token, { pageSize: 100 }),
  ]);
  return { regions, media: media.items.map(toMediaOption) };
}

export async function loadDestination(
  token: string,
  id: string,
): Promise<{ meta: DestinationMeta; values: DestinationFormValues }> {
  const d = await getApi().admin.destinations.get(token, id);
  return { meta: metaOf(d), values: toFormValues(d) };
}
