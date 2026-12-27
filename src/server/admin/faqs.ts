import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDictionary } from '@/i18n';
import type { ContentFormState } from '@/lib/admin/content-state';
import {
  changedFaqFields,
  emptyFaqForm,
  NEW_FAQ_CARRY,
  parseFaqForm,
  parseScopeKey,
  toFaqFormValues,
  type FaqCarry,
  type FaqFormValues,
  type FaqScope,
} from '@/lib/admin/faq-form';
import { parseListParams, type ListParams, type ListSpec } from '@/lib/list-params';
import {
  adminFaqSchema,
  faqCategorySchema,
  versionSchema,
  type AdminFaq,
  type ContentStatus,
  type FaqInput,
  type PageMeta,
} from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { assertSameOrigin } from '@/server/security/csrf';
import { requireSuperadmin } from '@/server/session/admin';
import { storeOf, type ContentModule } from './content-actions';
import { loadDestinationOptions, loadPackageOptions, type Option } from './editor-data';

type RawParams = Record<string, string | string[] | undefined>;
const l = getDictionary('en').admin.faqs;

export type FaqFormState = ContentFormState<FaqFormValues>;

export const faqListSpec: ListSpec = {
  sorts: ['position', 'updatedAt'],
  defaultSort: 'position',
  statuses: ['draft', 'published', 'archived'],
  filters: { category: faqCategorySchema.options, scope: ['general', 'destination', 'package'] },
};

export type FaqRow = {
  id: string;
  question: string;
  category: AdminFaq['category'];
  /** Where it shows: "Everywhere" or the destination's or package's name. */
  place: string;
  status: ContentStatus;
  updatedAt: string;
};

export type FaqPlaces = { destinations: Option[]; packages: Option[] };

export async function loadFaqPlaces(token: string): Promise<FaqPlaces> {
  const [destinations, packages] = await Promise.all([
    loadDestinationOptions(token),
    loadPackageOptions(token),
  ]);
  return { destinations, packages };
}

function placeName(scope: FaqScope, places: FaqPlaces): string {
  if (scope.type === 'destination')
    return places.destinations.find((d) => d.id === scope.destinationId)?.name ?? l.unknownPlace;
  if (scope.type === 'package')
    return places.packages.find((p) => p.id === scope.packageId)?.name ?? l.unknownPlace;
  return l.scopes.general;
}

export async function loadFaqList(
  token: string,
  raw: RawParams,
): Promise<{ params: ListParams; page: PageMeta & { items: FaqRow[] } }> {
  const params = parseListParams(raw, faqListSpec);
  const [result, places] = await Promise.all([
    getApi().admin.faqs.list(token, {
      page: params.page,
      pageSize: params.pageSize,
      sort: params.sort,
      ...(params.q ? { q: params.q } : {}),
      ...(params.status ? { status: params.status as ContentStatus } : {}),
      filters: { category: params.filters.category, scope: params.filters.scope },
    }),
    loadFaqPlaces(token),
  ]);
  return {
    params,
    page: {
      ...result,
      items: result.items.map((f) => ({
        id: f.id,
        question: f.question,
        category: f.category,
        place: placeName(f.scope, places),
        status: f.status,
        updatedAt: f.updatedAt,
      })),
    },
  };
}

export type FaqMeta = {
  id: string;
  question: string;
  status: ContentStatus;
  version: number;
  updatedAt: string;
  isDeletable: boolean;
};

export async function loadFaq(
  token: string,
  id: string,
): Promise<{ meta: FaqMeta; values: FaqFormValues }> {
  const f = await getApi().admin.faqs.get(token, id);
  return {
    meta: {
      id: f.id,
      question: f.question,
      status: f.status,
      version: f.version,
      updatedAt: f.updatedAt,
      isDeletable: f.publishedAt == null,
    },
    values: toFaqFormValues(f),
  };
}

/** The public page an FAQ shows on: /faqs, or its destination's or package's page. */
async function scopePath(scope: FaqScope, token: string): Promise<string | null> {
  const api = getApi().admin;
  if (scope.type === 'destination') {
    const d = await api.destinations.get(token, scope.destinationId).catch(() => null);
    return d ? `/destinations/${d.slug}` : null;
  }
  if (scope.type === 'package') {
    const p = await api.packages.get(token, scope.packageId).catch(() => null);
    return p ? `/packages/${p.slug}` : null;
  }
  return '/faqs';
}

async function faqPublicPaths(saved: AdminFaq, previous: AdminFaq | null, token: string) {
  const paths = await Promise.all(
    [saved.scope, previous?.scope].flatMap((s) => (s ? [scopePath(s, token)] : [])),
  );
  // The homepage's questions section shows general FAQs.
  return [...new Set(['/', ...paths.filter((p): p is string => p !== null)])];
}

export const faqModule: ContentModule<FaqFormValues, FaqInput, AdminFaq, FaqCarry> = {
  listPath: '/admin/faqs',
  store: () => storeOf(getApi().admin.faqs),
  parse: parseFaqForm,
  carryOf: (f) => ({ position: f.position }),
  newCarry: NEW_FAQ_CARRY,
  emptyValues: emptyFaqForm,
  toFormValues: toFaqFormValues,
  changed: changedFaqFields,
  parseStored: (raw) => adminFaqSchema.safeParse(raw).data ?? null,
  publicPaths: faqPublicPaths,
  messages: { ...l.errors, conflictTitle: l.conflict.title },
};

// ---------------------------------------------------------------- order

export type FaqOrderItem = { id: string; version: number; question: string; status: ContentStatus };

const sameScope = (a: FaqScope, b: FaqScope) =>
  a.type === b.type &&
  (a.type !== 'destination' || (b.type === 'destination' && a.destinationId === b.destinationId)) &&
  (a.type !== 'package' || (b.type === 'package' && a.packageId === b.packageId));

/** Every FAQ of one kind of place, top first: the backend gives 100 a page at most. */
async function allFaqs(token: string, scope: FaqScope['type']): Promise<AdminFaq[]> {
  const items: AdminFaq[] = [];
  for (let page = 1, last = 1; page <= last; page += 1) {
    const result = await getApi().admin.faqs.list(token, {
      page,
      pageSize: 100,
      sort: 'position',
      filters: { scope },
    });
    items.push(...result.items);
    last = result.totalPages;
  }
  return items;
}

/** The FAQs of one place that visitors can see or soon will (archived ones are left out), top first. */
export async function loadFaqOrder(
  token: string,
  rawScope: string | undefined,
): Promise<{ scope: FaqScope; places: FaqPlaces; items: FaqOrderItem[] }> {
  const scope = parseScopeKey(rawScope);
  const [faqs, places] = await Promise.all([allFaqs(token, scope.type), loadFaqPlaces(token)]);
  const items = faqs
    .filter((f) => f.status !== 'archived' && sameScope(f.scope, scope))
    .map((f) => ({ id: f.id, version: f.version, question: f.question, status: f.status }));
  return { scope, places, items };
}

export type FaqOrderState =
  | { status: 'idle' }
  | { status: 'saved'; at: number }
  | { status: 'conflict'; at: number }
  | { status: 'error'; message: string; at: number };

const orderFormSchema = z.object({
  scope: z.string().max(80),
  ids: z.array(z.uuid()).min(1).max(500),
  versions: z.array(z.coerce.number().pipe(versionSchema)).min(1).max(500),
});

/**
 * Save the order shown. Origin → fields → session → backend. The backend
 * refuses the whole order if any FAQ changed since the screen loaded; the
 * screen then keeps the owner's order and offers to reload.
 */
export async function runSaveFaqOrder(form: FormData): Promise<FaqOrderState> {
  await assertSameOrigin();
  const parsed = orderFormSchema.safeParse({
    scope: form.get('scope'),
    ids: form.getAll('ids'),
    versions: form.getAll('versions'),
  });
  if (!parsed.success || parsed.data.ids.length !== parsed.data.versions.length) {
    return { status: 'error', message: l.order.errors.general, at: Date.now() };
  }
  const { accessToken } = await requireSuperadmin('/admin/faqs/order');
  const { ids, versions } = parsed.data;
  const scope = parseScopeKey(parsed.data.scope);
  try {
    await getApi().admin.faqs.order(accessToken, {
      items: ids.map((id, i) => ({ id, version: versions[i] ?? 0 })),
    });
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.status === 409) return { status: 'conflict', at: Date.now() };
    if (e.status === 404) return { status: 'error', message: l.order.errors.gone, at: Date.now() };
    return { status: 'error', message: l.order.errors.general, at: Date.now() };
  }
  revalidatePath('/admin/faqs');
  revalidatePath('/admin/faqs/order');
  const path = await scopePath(scope, accessToken);
  if (path) revalidatePath(path);
  revalidatePath('/');
  return { status: 'saved', at: Date.now() };
}
