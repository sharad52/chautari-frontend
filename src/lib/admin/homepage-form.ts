import {
  homepageDataSchemaFor,
  type AdminHomepageSection,
  type HomepageSectionType,
  type ImageRef,
} from '@/lib/schemas';
import { fieldErrorsOf } from './field-messages';
import { formReader } from './form-read';

export type SectionRow = { title: string; body: string; label: string; href: string };

/** What the owner typed, for every section type; each type uses some of it. */
export type SectionFormValues = {
  eyebrow: string;
  title: string;
  lead: string;
  body: string;
  searchPlaceholder: string;
  ctaLabel: string;
  limit: string;
  image: ImageRef | null;
  rows: SectionRow[];
  points: string[];
  ids: string[];
};

export type SectionFormState =
  | { status: 'idle' }
  | { status: 'saved'; at: number }
  | {
      status: 'invalid';
      values: SectionFormValues;
      fieldErrors: Record<string, string>;
      at: number;
    }
  | { status: 'error'; message: string; at: number };

/** Where each type keeps its rows and its picked ids: also their field names. */
export const ROWS_OF: Partial<Record<HomepageSectionType, 'items' | 'steps' | 'popularSearches'>> =
  {
    hero: 'popularSearches',
    valueProps: 'items',
    howItWorks: 'steps',
  };
export const IDS_OF: Partial<
  Record<HomepageSectionType, 'destinationIds' | 'testimonialIds' | 'faqIds'>
> = {
  popularDestinations: 'destinationIds',
  testimonials: 'testimonialIds',
  faq: 'faqIds',
};
export const ROW_LIMITS = { items: 6, steps: 6, popularSearches: 6 } as const;

const empty: SectionFormValues = {
  eyebrow: '',
  title: '',
  lead: '',
  body: '',
  searchPlaceholder: '',
  ctaLabel: '',
  limit: '',
  image: null,
  rows: [],
  points: [],
  ids: [],
};
const row = (r: Partial<SectionRow>): SectionRow => ({
  title: r.title ?? '',
  body: r.body ?? '',
  label: r.label ?? '',
  href: r.href ?? '',
});

export function toSectionFormValues(s: AdminHomepageSection): SectionFormValues {
  switch (s.type) {
    case 'hero':
      return {
        ...empty,
        eyebrow: s.data.eyebrow,
        title: s.data.title,
        lead: s.data.lead,
        image: s.data.image,
        searchPlaceholder: s.data.searchPlaceholder,
        rows: s.data.popularSearches.map(row),
      };
    case 'nextDepartures':
      return { ...empty, title: s.data.title, lead: s.data.lead, limit: String(s.data.limit) };
    case 'valueProps':
      return { ...empty, title: s.data.title, rows: s.data.items.map(row) };
    case 'popularDestinations':
      return { ...empty, title: s.data.title, lead: s.data.lead, ids: s.data.destinationIds };
    case 'regions':
      return { ...empty, title: s.data.title, lead: s.data.lead };
    case 'howItWorks':
      return { ...empty, title: s.data.title, rows: s.data.steps.map(row) };
    case 'guidesCta':
      return {
        ...empty,
        title: s.data.title,
        body: s.data.body,
        points: s.data.points,
        ctaLabel: s.data.ctaLabel,
      };
    case 'testimonials':
      return { ...empty, title: s.data.title, ids: s.data.testimonialIds };
    case 'faq':
      return { ...empty, title: s.data.title, ids: s.data.faqIds };
  }
}

/**
 * Reads one section's form and checks it against that type's schema. Only
 * the fields of the fixed section types exist: there is no free-form block.
 */
export function parseSectionForm(
  type: HomepageSectionType,
  fd: FormData,
): {
  values: SectionFormValues;
  result: { ok: true; data: unknown } | { ok: false; fieldErrors: Record<string, string> };
} {
  const { str, all, image, indexes } = formReader(fd);
  const rowsName = ROWS_OF[type];
  const idsName = IDS_OF[type];
  const rowKeys =
    rowsName === 'popularSearches' ? (['label', 'href'] as const) : (['title', 'body'] as const);
  const values: SectionFormValues = {
    eyebrow: str('eyebrow'),
    title: str('title'),
    lead: str('lead'),
    body: str('body'),
    searchPlaceholder: str('searchPlaceholder'),
    ctaLabel: str('ctaLabel'),
    limit: str('limit'),
    image: image('image'),
    rows: rowsName
      ? indexes(rowsName, rowKeys[0], ROW_LIMITS[rowsName] + 1)
          .map((i) =>
            row(Object.fromEntries(rowKeys.map((k) => [k, str(`${rowsName}.${i}.${k}`)]))),
          )
          .filter((r) => rowKeys.some((k) => r[k].trim() !== ''))
      : [],
    points: all('points').filter((p) => p.trim() !== ''),
    ids: idsName ? [...new Set(all(idsName))] : [],
  };
  const v = values;
  const rows = (keys: readonly (keyof SectionRow)[]) =>
    v.rows.map((r) => Object.fromEntries(keys.map((k) => [k, k === 'body' ? r[k] : r[k].trim()])));
  const data: Record<HomepageSectionType, unknown> = {
    hero: {
      eyebrow: v.eyebrow,
      title: v.title,
      lead: v.lead,
      image: v.image,
      searchPlaceholder: v.searchPlaceholder,
      popularSearches: rows(['label', 'href']),
    },
    nextDepartures: {
      title: v.title,
      lead: v.lead,
      limit: /^\d{1,2}$/.test(v.limit) ? Number(v.limit) : undefined,
    },
    valueProps: { title: v.title, items: rows(['title', 'body']) },
    popularDestinations: { title: v.title, lead: v.lead, destinationIds: v.ids },
    regions: { title: v.title, lead: v.lead },
    howItWorks: { title: v.title, steps: rows(['title', 'body']) },
    guidesCta: {
      title: v.title,
      body: v.body,
      points: v.points.map((p) => p.trim()),
      ctaLabel: v.ctaLabel,
    },
    testimonials: { title: v.title, testimonialIds: v.ids },
    faq: { title: v.title, faqIds: v.ids },
  };
  const parsed = homepageDataSchemaFor(type).safeParse(data[type]);
  if (parsed.success) return { values, result: { ok: true, data: parsed.data } };
  return { values, result: { ok: false, fieldErrors: fieldErrorsOf(parsed.error.issues) } };
}
