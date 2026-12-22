import 'server-only';
import { getDictionary } from '@/i18n';
import type { ContentFormState } from '@/lib/admin/content-state';
import {
  changedGuideFields,
  emptyGuideForm,
  NEW_GUIDE_CARRY,
  parseGuideForm,
  toGuideFormValues,
  type GuideCarry,
  type GuideFormValues,
} from '@/lib/admin/guide-form';
import { parseListParams, type ListParams, type ListSpec } from '@/lib/list-params';
import {
  adminGuideSchema,
  guideAvailabilitySchema,
  type AdminGuide,
  type ContentStatus,
  type GuideInput,
  type PageMeta,
} from '@/lib/schemas';
import { getApi } from '@/server/api';
import { storeOf, type ContentModule } from './content-actions';

type RawParams = Record<string, string | string[] | undefined>;
const l = getDictionary('en').admin.guides;

export type GuideFormState = ContentFormState<GuideFormValues>;

export const guideListSpec: ListSpec = {
  sorts: ['name', 'updatedAt', 'experience'],
  defaultSort: 'name',
  statuses: ['draft', 'published', 'archived'],
  filters: { availability: guideAvailabilitySchema.options },
};

/** A list row: no licence number or contact details, which the list never shows. */
export type GuideRow = {
  id: string;
  name: string;
  languages: string[];
  yearsExperience: number;
  availability: AdminGuide['availability'];
  status: ContentStatus;
  updatedAt: string;
};

export async function loadGuideList(
  token: string,
  raw: RawParams,
): Promise<{ params: ListParams; page: PageMeta & { items: GuideRow[] } }> {
  const params = parseListParams(raw, guideListSpec);
  const result = await getApi().admin.guides.list(token, {
    page: params.page,
    pageSize: params.pageSize,
    sort: params.sort,
    ...(params.q ? { q: params.q } : {}),
    ...(params.status ? { status: params.status as ContentStatus } : {}),
    filters: { availability: params.filters.availability },
  });
  return {
    params,
    page: {
      ...result,
      items: result.items.map((g) => ({
        id: g.id,
        name: g.name,
        languages: g.languages,
        yearsExperience: g.yearsExperience,
        availability: g.availability,
        status: g.status,
        updatedAt: g.updatedAt,
      })),
    },
  };
}

export type GuideMeta = {
  id: string;
  name: string;
  slug: string;
  status: ContentStatus;
  version: number;
  updatedAt: string;
  /** Never published. The backend still refuses while a package uses the guide. */
  isDeletable: boolean;
};

export async function loadGuide(
  token: string,
  id: string,
): Promise<{ meta: GuideMeta; values: GuideFormValues }> {
  const g = await getApi().admin.guides.get(token, id);
  return {
    meta: {
      id: g.id,
      name: g.name,
      slug: g.slug,
      status: g.status,
      version: g.version,
      updatedAt: g.updatedAt,
      isDeletable: g.publishedAt == null,
    },
    values: toGuideFormValues(g),
  };
}

/** A guide shows on /guides, its own page, its destinations' pages and the packages it leads. */
async function guidePublicPaths(saved: AdminGuide, previous: AdminGuide | null, token: string) {
  const api = getApi().admin;
  const paths = new Set(['/guides', `/guides/${saved.slug}`, '/packages']);
  if (previous) paths.add(`/guides/${previous.slug}`);
  const destinationIds = new Set([...saved.destinationIds, ...(previous?.destinationIds ?? [])]);
  const [destinations, packages] = await Promise.all([
    Promise.all([...destinationIds].map((id) => api.destinations.get(token, id).catch(() => null))),
    api.packages.list(token, { pageSize: 100 }),
  ]);
  for (const d of destinations) if (d) paths.add(`/destinations/${d.slug}`);
  for (const p of packages.items)
    if (p.guideIds.includes(saved.id)) paths.add(`/packages/${p.slug}`);
  return [...paths];
}

export const guideModule: ContentModule<GuideFormValues, GuideInput, AdminGuide, GuideCarry> = {
  listPath: '/admin/guides',
  store: () => storeOf(getApi().admin.guides),
  parse: parseGuideForm,
  carryOf: () => NEW_GUIDE_CARRY,
  newCarry: NEW_GUIDE_CARRY,
  emptyValues: emptyGuideForm,
  toFormValues: toGuideFormValues,
  changed: changedGuideFields,
  parseStored: (raw) => adminGuideSchema.safeParse(raw).data ?? null,
  publicPaths: guidePublicPaths,
  messages: { ...l.errors, conflictTitle: l.conflict.title },
};
