import 'server-only';
import { getDictionary } from '@/i18n';
import type { ContentFormState } from '@/lib/admin/content-state';
import {
  changedTestimonialFields,
  emptyTestimonialForm,
  NEW_TESTIMONIAL_CARRY,
  parseTestimonialForm,
  toTestimonialFormValues,
  type TestimonialCarry,
  type TestimonialFormValues,
} from '@/lib/admin/testimonial-form';
import { todayInNepal } from '@/lib/dates';
import { parseListParams, type ListParams, type ListSpec } from '@/lib/list-params';
import {
  adminTestimonialSchema,
  type AdminTestimonial,
  type ContentStatus,
  type PageMeta,
  type TestimonialInput,
} from '@/lib/schemas';
import { getApi } from '@/server/api';
import { storeOf, type ContentModule } from './content-actions';

type RawParams = Record<string, string | string[] | undefined>;
const l = getDictionary('en').admin.testimonials;

export type TestimonialFormState = ContentFormState<TestimonialFormValues>;

export const testimonialListSpec: ListSpec = {
  sorts: ['tripMonth', 'updatedAt'],
  defaultSort: 'tripMonth',
  statuses: ['draft', 'published', 'archived'],
};

export type TestimonialRow = {
  id: string;
  authorName: string;
  authorCountry: string;
  tripMonth: string;
  hasConsent: boolean;
  status: ContentStatus;
  updatedAt: string;
};

export async function loadTestimonialList(
  token: string,
  raw: RawParams,
): Promise<{ params: ListParams; page: PageMeta & { items: TestimonialRow[] } }> {
  const params = parseListParams(raw, testimonialListSpec);
  const result = await getApi().admin.testimonials.list(token, {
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
      items: result.items.map((t) => ({
        id: t.id,
        authorName: t.authorName,
        authorCountry: t.authorCountry,
        tripMonth: t.tripMonth,
        hasConsent: t.consent !== null,
        status: t.status,
        updatedAt: t.updatedAt,
      })),
    },
  };
}

export type TestimonialMeta = {
  id: string;
  authorName: string;
  status: ContentStatus;
  version: number;
  updatedAt: string;
  isDeletable: boolean;
};

export async function loadTestimonial(
  token: string,
  id: string,
): Promise<{ meta: TestimonialMeta; values: TestimonialFormValues }> {
  const t = await getApi().admin.testimonials.get(token, id);
  return {
    meta: {
      id: t.id,
      authorName: t.authorName,
      status: t.status,
      version: t.version,
      updatedAt: t.updatedAt,
      isDeletable: t.publishedAt == null,
    },
    values: toTestimonialFormValues(t),
  };
}

/** Testimonials show on the homepage (when picked) and on their destination's page. */
async function testimonialPublicPaths(
  saved: AdminTestimonial,
  previous: AdminTestimonial | null,
  token: string,
) {
  const api = getApi().admin;
  const ids = [
    ...new Set([saved.destinationId, previous?.destinationId].filter((x): x is string => !!x)),
  ];
  const destinations = await Promise.all(
    ids.map((id) => api.destinations.get(token, id).catch(() => null)),
  );
  return ['/', ...destinations.flatMap((d) => (d ? [`/destinations/${d.slug}`] : []))];
}

export const testimonialModule: ContentModule<
  TestimonialFormValues,
  TestimonialInput,
  AdminTestimonial,
  TestimonialCarry
> = {
  listPath: '/admin/testimonials',
  store: () => storeOf(getApi().admin.testimonials),
  // Dates are checked against today in Nepal, on the server.
  parse: (form) => parseTestimonialForm(form, todayInNepal()),
  carryOf: () => NEW_TESTIMONIAL_CARRY,
  newCarry: NEW_TESTIMONIAL_CARRY,
  emptyValues: emptyTestimonialForm,
  toFormValues: toTestimonialFormValues,
  changed: changedTestimonialFields,
  parseStored: (raw) => adminTestimonialSchema.safeParse(raw).data ?? null,
  publicPaths: testimonialPublicPaths,
  messages: { ...l.errors, conflictTitle: l.conflict.title },
};
