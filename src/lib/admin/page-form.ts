import type { z } from 'zod';
import { pageInputSchema, type PageInput } from '@/lib/schemas';
import { changedKeys } from './content-state';
import { fieldErrorsOf } from './field-messages';
import { formReader } from './form-read';
import { slugify } from './slug';

export type PageFormValues = {
  title: string;
  slug: string;
  summary: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
};

export const emptyPageForm: PageFormValues = {
  title: '',
  slug: '',
  summary: '',
  body: '',
  seoTitle: '',
  seoDescription: '',
};

/** The share image is not edited here yet, so a save keeps the stored one. */
export type PageCarry = { ogImageId: string | null };
export const NEW_PAGE_CARRY: PageCarry = { ogImageId: null };

export function toPageFormValues(p: z.input<typeof pageInputSchema>): PageFormValues {
  return {
    title: p.title,
    slug: p.slug,
    summary: p.summary ?? '',
    body: p.body,
    seoTitle: p.seo?.title ?? '',
    seoDescription: p.seo?.description ?? '',
  };
}

export const changedPageFields = (a: PageFormValues, b: PageFormValues) => changedKeys(a, b);

export type PageFormResult =
  { ok: true; input: PageInput } | { ok: false; fieldErrors: Record<string, string> };

/** Reserved addresses (`admin`, `packages`…) are refused here and again by the backend. */
export function parsePageForm(
  fd: FormData,
  carry: PageCarry,
): { values: PageFormValues; result: PageFormResult } {
  const { str } = formReader(fd);
  const v: PageFormValues = {
    title: str('title'),
    slug: str('slug'),
    summary: str('summary'),
    body: str('body'),
    seoTitle: str('seo.title'),
    seoDescription: str('seo.description'),
  };
  const parsed = pageInputSchema.safeParse({
    title: v.title,
    slug: v.slug.trim() || slugify(v.title),
    summary: v.summary.trim(),
    body: v.body,
    seo: {
      ...(v.seoTitle.trim() ? { title: v.seoTitle.trim() } : {}),
      ...(v.seoDescription.trim() ? { description: v.seoDescription.trim() } : {}),
      ...(carry.ogImageId ? { ogImageId: carry.ogImageId } : {}),
    },
  });
  if (parsed.success) return { values: v, result: { ok: true, input: parsed.data } };
  return { values: v, result: { ok: false, fieldErrors: fieldErrorsOf(parsed.error.issues) } };
}
