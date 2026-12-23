import 'server-only';
import { getDictionary } from '@/i18n';
import type { ContentFormState } from '@/lib/admin/content-state';
import {
  changedPageFields,
  emptyPageForm,
  NEW_PAGE_CARRY,
  parsePageForm,
  toPageFormValues,
  type PageCarry,
  type PageFormValues,
} from '@/lib/admin/page-form';
import { parseListParams, type ListParams, type ListSpec } from '@/lib/list-params';
import {
  adminPageSchema,
  type AdminPage,
  type ContentStatus,
  type PageInput,
  type PageMeta,
} from '@/lib/schemas';
import { getApi } from '@/server/api';
import { storeOf, type ContentModule } from './content-actions';

type RawParams = Record<string, string | string[] | undefined>;
const l = getDictionary('en').admin.pages;

export type PageFormState = ContentFormState<PageFormValues>;

export const pageListSpec: ListSpec = {
  sorts: ['title', 'updatedAt'],
  defaultSort: 'title',
  statuses: ['draft', 'published', 'archived'],
};

export type PageRow = {
  id: string;
  title: string;
  slug: string;
  status: ContentStatus;
  updatedAt: string;
};

export async function loadPageList(
  token: string,
  raw: RawParams,
): Promise<{ params: ListParams; page: PageMeta & { items: PageRow[] } }> {
  const params = parseListParams(raw, pageListSpec);
  const result = await getApi().admin.pages.list(token, {
    page: params.page,
    pageSize: params.pageSize,
    sort: params.sort,
    ...(params.q ? { q: params.q } : {}),
    ...(params.status ? { status: params.status as ContentStatus } : {}),
  });
  return {
    params,
    page: {
      ...result,
      items: result.items.map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        status: p.status,
        updatedAt: p.updatedAt,
      })),
    },
  };
}

export type PageMetaRow = {
  id: string;
  title: string;
  slug: string;
  status: ContentStatus;
  version: number;
  updatedAt: string;
  /** Never published. Links to it from the footer may still exist, so the backend decides. */
  isDeletable: boolean;
};

export async function loadPage(
  token: string,
  id: string,
): Promise<{ meta: PageMetaRow; values: PageFormValues }> {
  const p = await getApi().admin.pages.get(token, id);
  return {
    meta: {
      id: p.id,
      title: p.title,
      slug: p.slug,
      status: p.status,
      version: p.version,
      updatedAt: p.updatedAt,
      isDeletable: p.publishedAt == null,
    },
    values: toPageFormValues(p),
  };
}

/** A page lives at /<slug>; a new slug leaves the old address to 404. */
async function pagePublicPaths(saved: AdminPage, previous: AdminPage | null) {
  const paths = new Set([`/${saved.slug}`, '/sitemap.xml']);
  if (previous) paths.add(`/${previous.slug}`);
  return [...paths];
}

export const pageModule: ContentModule<PageFormValues, PageInput, AdminPage, PageCarry> = {
  listPath: '/admin/pages',
  store: () => storeOf(getApi().admin.pages),
  parse: parsePageForm,
  carryOf: (p) => ({ ogImageId: p.seo?.ogImageId ?? null }),
  newCarry: NEW_PAGE_CARRY,
  emptyValues: emptyPageForm,
  toFormValues: toPageFormValues,
  changed: changedPageFields,
  parseStored: (raw) => adminPageSchema.safeParse(raw).data ?? null,
  publicPaths: pagePublicPaths,
  messages: { ...l.errors, conflictTitle: l.conflict.title },
};
