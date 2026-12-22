import type { z } from 'zod';
import { guideInputSchema, type GuideInput, type ImageRef } from '@/lib/schemas';
import { changedKeys } from './content-state';
import { fieldErrorsOf } from './field-messages';
import { formReader, numText, whole } from './form-read';
import { slugify } from './slug';

export type GuideFormValues = {
  name: string;
  slug: string;
  photo: ImageRef | null;
  bio: string;
  languages: string[];
  yearsExperience: string;
  destinationIds: string[];
  availability: string;
  availabilityNote: string;
  /** Private: never shown on the site. */
  licenceNumber: string;
  phone: string;
  email: string;
};

export const emptyGuideForm: GuideFormValues = {
  name: '',
  slug: '',
  photo: null,
  bio: '',
  languages: [],
  yearsExperience: '',
  destinationIds: [],
  availability: 'available',
  availabilityNote: '',
  licenceNumber: '',
  phone: '',
  email: '',
};

/** Languages offered as checkboxes (ISO 639-1), besides any a guide already has. */
export const GUIDE_LANGUAGES = [
  'ne',
  'en',
  'hi',
  'zh',
  'ja',
  'ko',
  'fr',
  'de',
  'es',
  'it',
  'nl',
  'pl',
  'ru',
  'he',
  'pt',
] as const;

/** A guide has no fields outside the form. */
export type GuideCarry = Record<string, never>;
export const NEW_GUIDE_CARRY: GuideCarry = {};

export function toGuideFormValues(g: z.input<typeof guideInputSchema>): GuideFormValues {
  return {
    name: g.name,
    slug: g.slug,
    photo: g.photo ?? null,
    bio: g.bio ?? '',
    languages: [...g.languages],
    yearsExperience: numText(g.yearsExperience),
    destinationIds: [...(g.destinationIds ?? [])],
    availability: g.availability,
    availabilityNote: g.availabilityNote ?? '',
    licenceNumber: g.licenceNumber ?? '',
    phone: g.contact?.phone ?? '',
    email: g.contact?.email ?? '',
  };
}

export const changedGuideFields = (a: GuideFormValues, b: GuideFormValues) => changedKeys(a, b);

/** "+977 981-234 5678" → "+9779812345678": spaces, dashes, dots and brackets are dropped. */
const tidyPhone = (s: string) => s.replace(/[\s\-().]/g, '');

export type GuideFormResult =
  { ok: true; input: GuideInput } | { ok: false; fieldErrors: Record<string, string> };

export function parseGuideForm(fd: FormData): { values: GuideFormValues; result: GuideFormResult } {
  const { str, all, image } = formReader(fd);
  const v: GuideFormValues = {
    name: str('name'),
    slug: str('slug'),
    photo: image('photo'),
    bio: str('bio'),
    languages: all('languages'),
    yearsExperience: str('yearsExperience'),
    destinationIds: all('destinationIds'),
    availability: str('availability'),
    availabilityNote: str('availabilityNote'),
    licenceNumber: str('licenceNumber'),
    phone: str('contact.phone'),
    email: str('contact.email'),
  };
  const phone = tidyPhone(v.phone);
  const email = v.email.trim();
  const parsed = guideInputSchema.safeParse({
    name: v.name,
    slug: v.slug.trim() || slugify(v.name),
    photo: v.photo,
    bio: v.bio,
    languages: v.languages,
    yearsExperience: whole(v.yearsExperience),
    destinationIds: v.destinationIds,
    availability: v.availability,
    availabilityNote: v.availabilityNote,
    licenceNumber: v.licenceNumber.trim() || null,
    contact: { ...(phone ? { phone } : {}), ...(email ? { email } : {}) },
  });
  if (parsed.success) return { values: v, result: { ok: true, input: parsed.data } };
  return { values: v, result: { ok: false, fieldErrors: fieldErrorsOf(parsed.error.issues) } };
}
