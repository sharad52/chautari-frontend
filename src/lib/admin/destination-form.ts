import type { z } from 'zod';
import { destinationInputSchema, type DestinationInput, type ImageRef } from '@/lib/schemas';
import { fieldErrorsOf } from './field-messages';
import { slugify } from './slug';

/**
 * The destination form as the browser holds it: text as typed, so a failed
 * save shows exactly what the owner wrote. Field names in the posted form
 * are the API's paths (`typicalDays.max`, `gallery.2.alt`), so server and
 * backend errors land on the right field without a mapping table.
 */
export type DestinationFormValues = {
  name: string;
  slug: string;
  regionId: string;
  summary: string;
  description: string;
  difficulty: string;
  typicalDaysMin: string;
  typicalDaysMax: string;
  maxAltitudeM: string;
  bestSeasons: string[];
  permits: string[];
  startPoint: string;
  endPoint: string;
  /** '' for none. */
  referenceRouteId: string;
  coverImage: ImageRef | null;
  gallery: ImageRef[];
  seoTitle: string;
  seoDescription: string;
};

export const emptyDestinationForm: DestinationFormValues = {
  name: '',
  slug: '',
  regionId: '',
  summary: '',
  description: '',
  difficulty: '',
  typicalDaysMin: '',
  typicalDaysMax: '',
  maxAltitudeM: '',
  bestSeasons: [],
  permits: [],
  startPoint: '',
  endPoint: '',
  referenceRouteId: '',
  coverImage: null,
  gallery: [],
  seoTitle: '',
  seoDescription: '',
};

/** Fields the form does not edit, kept from the stored item (never from the browser). */
export type DestinationCarry = {
  popularity: number;
  ogImageId: string | null | undefined;
};
export const NEW_DESTINATION_CARRY: DestinationCarry = {
  popularity: 0,
  ogImageId: null,
};

type Editable = Pick<
  DestinationInput,
  | 'name'
  | 'slug'
  | 'regionId'
  | 'summary'
  | 'description'
  | 'difficulty'
  | 'typicalDays'
  | 'maxAltitudeM'
  | 'bestSeasons'
  | 'permits'
  | 'startPoint'
  | 'endPoint'
  | 'referenceRouteId'
  | 'coverImage'
  | 'gallery'
  | 'seo'
>;

export function toFormValues(d: Editable): DestinationFormValues {
  return {
    name: d.name,
    slug: d.slug,
    regionId: d.regionId,
    summary: d.summary,
    description: d.description ?? '',
    difficulty: d.difficulty,
    typicalDaysMin: String(d.typicalDays.min),
    typicalDaysMax: String(d.typicalDays.max),
    maxAltitudeM: String(d.maxAltitudeM),
    bestSeasons: [...d.bestSeasons],
    permits: [...(d.permits ?? [])],
    startPoint: d.startPoint,
    endPoint: d.endPoint,
    referenceRouteId: d.referenceRouteId ?? '',
    coverImage: d.coverImage ?? null,
    gallery: [...(d.gallery ?? [])],
    seoTitle: d.seo?.title ?? '',
    seoDescription: d.seo?.description ?? '',
  };
}

/** Which form fields differ, in form order. Used to explain an edit conflict. */
export function changedFields(
  a: DestinationFormValues,
  b: DestinationFormValues,
): Array<keyof DestinationFormValues> {
  return (Object.keys(a) as Array<keyof DestinationFormValues>).filter(
    (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
  );
}

const MAX_GALLERY_SLOTS = 50;

function readValues(fd: FormData): DestinationFormValues {
  const str = (name: string) => {
    const v = fd.get(name);
    return typeof v === 'string' ? v : '';
  };
  const all = (name: string) => fd.getAll(name).filter((v): v is string => typeof v === 'string');
  const image = (prefix: string): ImageRef | null => {
    const mediaId = str(`${prefix}.mediaId`).trim();
    return mediaId ? { mediaId, alt: str(`${prefix}.alt`) } : null;
  };
  const indexes = [
    ...new Set([...fd.keys()].flatMap((k) => /^gallery\.(\d{1,2})\.mediaId$/.exec(k)?.[1] ?? [])),
  ]
    .map(Number)
    .sort((x, y) => x - y)
    .slice(0, MAX_GALLERY_SLOTS);
  return {
    name: str('name'),
    slug: str('slug'),
    regionId: str('regionId'),
    summary: str('summary'),
    description: str('description'),
    difficulty: str('difficulty'),
    typicalDaysMin: str('typicalDays.min'),
    typicalDaysMax: str('typicalDays.max'),
    maxAltitudeM: str('maxAltitudeM'),
    bestSeasons: all('bestSeasons'),
    permits: all('permits')
      .map((p) => p.trim())
      .filter(Boolean),
    startPoint: str('startPoint'),
    endPoint: str('endPoint'),
    referenceRouteId: str('referenceRouteId').trim(),
    coverImage: image('coverImage'),
    gallery: indexes.map((i) => image(`gallery.${i}`)).filter((g): g is ImageRef => g !== null),
    seoTitle: str('seo.title'),
    seoDescription: str('seo.description'),
  };
}

/** '' stays undefined (so "required" is reported); anything else must be a whole number. */
const whole = (s: string) =>
  s.trim() === '' ? undefined : /^-?\d+$/.test(s.trim()) ? Number(s) : Number.NaN;

export type DestinationFormResult =
  | { ok: true; input: z.output<typeof destinationInputSchema> }
  | { ok: false; fieldErrors: Record<string, string> };

/**
 * Reads and checks the posted form on the server with the same schema the
 * backend uses. Gallery errors are reported against the posted order, which
 * is the order the owner sees.
 */
export function parseDestinationForm(
  fd: FormData,
  carry: DestinationCarry,
): { values: DestinationFormValues; result: DestinationFormResult } {
  const v = readValues(fd);
  const seo = {
    ...(v.seoTitle.trim() ? { title: v.seoTitle.trim() } : {}),
    ...(v.seoDescription.trim() ? { description: v.seoDescription.trim() } : {}),
    ...(carry.ogImageId ? { ogImageId: carry.ogImageId } : {}),
  };
  const parsed = destinationInputSchema.safeParse({
    name: v.name,
    slug: v.slug.trim() || slugify(v.name),
    regionId: v.regionId,
    summary: v.summary,
    description: v.description,
    difficulty: v.difficulty,
    typicalDays: { min: whole(v.typicalDaysMin), max: whole(v.typicalDaysMax) },
    maxAltitudeM: whole(v.maxAltitudeM),
    bestSeasons: v.bestSeasons,
    permits: v.permits,
    startPoint: v.startPoint,
    endPoint: v.endPoint,
    referenceRouteId: v.referenceRouteId || null,
    coverImage: v.coverImage,
    gallery: v.gallery,
    popularity: carry.popularity,
    seo,
  });
  return {
    values: v,
    result: parsed.success
      ? { ok: true, input: parsed.data }
      : { ok: false, fieldErrors: fieldErrorsOf(parsed.error.issues) },
  };
}
