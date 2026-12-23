import type { z } from 'zod';
import { getDictionary } from '@/i18n';
import { testimonialInputSchema, type ImageRef, type TestimonialInput } from '@/lib/schemas';
import { changedKeys } from './content-state';
import { fieldErrorsOf } from './field-messages';
import { formReader } from './form-read';

const m = getDictionary('en').admin.testimonials.formErrors;

export type TestimonialFormValues = {
  authorName: string;
  authorCountry: string;
  quote: string;
  rating: string;
  tripMonth: string;
  destinationId: string;
  packageId: string;
  photo: ImageRef | null;
  consentGivenAt: string;
  consentMethod: string;
};

export const emptyTestimonialForm: TestimonialFormValues = {
  authorName: '',
  authorCountry: '',
  quote: '',
  rating: '',
  tripMonth: '',
  destinationId: '',
  packageId: '',
  photo: null,
  consentGivenAt: '',
  consentMethod: '',
};

/** A testimonial has no fields outside the form. */
export type TestimonialCarry = Record<string, never>;
export const NEW_TESTIMONIAL_CARRY: TestimonialCarry = {};

export function toTestimonialFormValues(
  t: z.input<typeof testimonialInputSchema>,
): TestimonialFormValues {
  return {
    authorName: t.authorName,
    authorCountry: t.authorCountry,
    quote: t.quote,
    rating: t.rating == null ? '' : String(t.rating),
    tripMonth: t.tripMonth,
    destinationId: t.destinationId ?? '',
    packageId: t.packageId ?? '',
    photo: t.photo ?? null,
    consentGivenAt: t.consent?.givenAt ?? '',
    consentMethod: t.consent?.method ?? '',
  };
}

export const changedTestimonialFields = (a: TestimonialFormValues, b: TestimonialFormValues) =>
  changedKeys(a, b);

export type TestimonialFormResult =
  { ok: true; input: TestimonialInput } | { ok: false; fieldErrors: Record<string, string> };

/**
 * Reads a testimonial. Consent needs both its date and how it was given;
 * neither the trek month nor the consent date may be after `today` (Nepal).
 * The backend refuses publishing without consent; this only reads the form.
 */
export function parseTestimonialForm(
  fd: FormData,
  today: string,
): { values: TestimonialFormValues; result: TestimonialFormResult } {
  const { str, image } = formReader(fd);
  const v: TestimonialFormValues = {
    authorName: str('authorName'),
    authorCountry: str('authorCountry'),
    quote: str('quote'),
    rating: str('rating'),
    tripMonth: str('tripMonth'),
    destinationId: str('destinationId'),
    packageId: str('packageId'),
    photo: image('photo'),
    consentGivenAt: str('consent.givenAt').trim(),
    consentMethod: str('consent.method'),
  };
  const extra: Record<string, string> = {};
  if (v.consentGivenAt && !v.consentMethod) extra['consent.method'] = m.consentMethod;
  if (!v.consentGivenAt && v.consentMethod) extra['consent.givenAt'] = m.consentDate;
  if (v.consentGivenAt && v.consentGivenAt > today) extra['consent.givenAt'] = m.consentFuture;
  if (v.tripMonth && v.tripMonth > today.slice(0, 7)) extra.tripMonth = m.tripFuture;

  const parsed = testimonialInputSchema.safeParse({
    authorName: v.authorName,
    authorCountry: v.authorCountry,
    quote: v.quote,
    rating: v.rating ? Number(v.rating) : null,
    tripMonth: v.tripMonth,
    destinationId: v.destinationId || null,
    packageId: v.packageId || null,
    photo: v.photo,
    consent:
      v.consentGivenAt && v.consentMethod
        ? { givenAt: v.consentGivenAt, method: v.consentMethod }
        : null,
  });
  if (parsed.success && Object.keys(extra).length === 0) {
    return { values: v, result: { ok: true, input: parsed.data } };
  }
  const fieldErrors = { ...(parsed.success ? {} : fieldErrorsOf(parsed.error.issues)), ...extra };
  return { values: v, result: { ok: false, fieldErrors } };
}
