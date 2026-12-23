import type { z } from 'zod';
import { getDictionary } from '@/i18n';
import { minorToInput, parseMoneyInput } from '@/lib/money-input';
import { packageInputSchema, type ImageRef, type PackageInput } from '@/lib/schemas';
import { changedKeys } from './content-state';
import { fieldErrorsOf } from './field-messages';
import { formReader, numText, whole } from './form-read';
import { slugify } from './slug';

export type PackageFormValues = {
  title: string;
  slug: string;
  destinationId: string;
  routeId: string;
  durationDays: string;
  /** As typed, in major units: "1,250.50". Read on the server only by parseMoneyInput. */
  price: string;
  currency: string;
  groupMin: string;
  groupMax: string;
  included: string[];
  notIncluded: string[];
  cancellationPolicy: string;
  /** '' for none. */
  leadGuideId: string;
  /** The other guides, without the lead. */
  guideIds: string[];
  coverImage: ImageRef | null;
  seoTitle: string;
  seoDescription: string;
};

export const emptyPackageForm: PackageFormValues = {
  title: '',
  slug: '',
  destinationId: '',
  routeId: '',
  durationDays: '',
  price: '',
  currency: 'USD',
  groupMin: '1',
  groupMax: '12',
  included: [],
  notIncluded: [],
  cancellationPolicy: '',
  leadGuideId: '',
  guideIds: [],
  coverImage: null,
  seoTitle: '',
  seoDescription: '',
};

/** Kept from the stored package: the form does not edit it. */
export type PackageCarry = { ogImageId: string | null };
export const NEW_PACKAGE_CARRY: PackageCarry = { ogImageId: null };

export function toPackageFormValues(p: z.input<typeof packageInputSchema>): PackageFormValues {
  const [lead = '', ...others] = p.guideIds ?? [];
  return {
    title: p.title,
    slug: p.slug,
    destinationId: p.destinationId,
    routeId: p.routeId,
    durationDays: numText(p.durationDays),
    price: minorToInput(p.pricePerPerson.amount),
    currency: p.pricePerPerson.currency,
    groupMin: numText(p.groupSize.min),
    groupMax: numText(p.groupSize.max),
    included: [...(p.included ?? [])],
    notIncluded: [...(p.notIncluded ?? [])],
    cancellationPolicy: p.cancellationPolicy ?? '',
    leadGuideId: lead,
    guideIds: others,
    coverImage: p.coverImage ?? null,
    seoTitle: p.seo?.title ?? '',
    seoDescription: p.seo?.description ?? '',
  };
}

export const changedPackageFields = (a: PackageFormValues, b: PackageFormValues) =>
  changedKeys(a, b);

const items = (list: string[]) => list.map((s) => s.trim()).filter(Boolean);

export type PackageFormResult =
  { ok: true; input: PackageInput } | { ok: false; fieldErrors: Record<string, string> };

/**
 * Reads the posted package on the server. The price is read only from the
 * text the owner typed, into integer minor units; nothing else in the post
 * can set it.
 */
export function parsePackageForm(
  fd: FormData,
  carry: PackageCarry,
): { values: PackageFormValues; result: PackageFormResult } {
  const { str, all, image } = formReader(fd);
  const v: PackageFormValues = {
    title: str('title'),
    slug: str('slug'),
    destinationId: str('destinationId'),
    routeId: str('routeId'),
    durationDays: str('durationDays'),
    price: str('pricePerPerson.amount'),
    currency: str('pricePerPerson.currency'),
    groupMin: str('groupSize.min'),
    groupMax: str('groupSize.max'),
    included: all('included'),
    notIncluded: all('notIncluded'),
    cancellationPolicy: str('cancellationPolicy'),
    leadGuideId: str('leadGuideId').trim(),
    guideIds: all('guideIds'),
    coverImage: image('coverImage'),
    seoTitle: str('seo.title'),
    seoDescription: str('seo.description'),
  };
  const m = getDictionary('en').admin.packages.price.errors;
  const money = v.price.trim() === '' ? null : parseMoneyInput(v.price);
  const others = v.guideIds.filter((g) => g && g !== v.leadGuideId);
  const parsed = packageInputSchema.safeParse({
    title: v.title,
    slug: v.slug.trim() || slugify(v.title),
    destinationId: v.destinationId,
    routeId: v.routeId,
    guideIds: v.leadGuideId ? [v.leadGuideId, ...others] : others,
    durationDays: whole(v.durationDays),
    // A refused amount still goes through the schema (as 1) so every other problem is listed too.
    pricePerPerson: {
      amount: money?.ok ? money.amount : money ? 1 : undefined,
      currency: v.currency,
    },
    groupSize: { min: whole(v.groupMin), max: whole(v.groupMax) },
    included: items(v.included),
    notIncluded: items(v.notIncluded),
    cancellationPolicy: v.cancellationPolicy,
    coverImage: v.coverImage,
    seo: {
      ...(v.seoTitle.trim() ? { title: v.seoTitle.trim() } : {}),
      ...(v.seoDescription.trim() ? { description: v.seoDescription.trim() } : {}),
      ...(carry.ogImageId ? { ogImageId: carry.ogImageId } : {}),
    },
  });
  const fieldErrors = parsed.success ? {} : fieldErrorsOf(parsed.error.issues);
  if (money && !money.ok) fieldErrors['pricePerPerson.amount'] = m[money.error];
  if (parsed.success && Object.keys(fieldErrors).length === 0) {
    return { values: v, result: { ok: true, input: parsed.data } };
  }
  return { values: v, result: { ok: false, fieldErrors } };
}
