import { z } from 'zod';

/**
 * Building blocks shared by every entity schema. They mirror the primitives in
 * docs/api/openapi.yaml (#/components/schemas). Object schemas below avoid
 * top-level refinements so they can be extended; cross-field rules live on the
 * field they report on (e.g. a range's `max`).
 */

export const uuidSchema = z.uuid();
export const slugSchema = z
  .string()
  .min(3)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens');
export const versionSchema = z.number().int().min(1);
export const timestampSchema = z.iso.datetime({ offset: true });

const isRealDate = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
};
/** 'YYYY-MM-DD' in Nepal time. */
export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(isRealDate, 'Not a real date');
export const yearMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const currencySchema = z.enum(['NPR', 'USD']);
/** Integer minor units (paisa, cents). Never converted between currencies. */
export const moneySchema = z.object({
  amount: z.number().int().min(0),
  currency: currencySchema,
});
export const priceSchema = z.object({
  amount: z.number().int().min(1).max(100_000_000),
  currency: currencySchema,
});

export const contentStatusSchema = z.enum(['draft', 'published', 'archived']);
export const statusActionSchema = z.enum(['publish', 'unpublish', 'archive']);
export const difficultySchema = z.enum(['easy', 'moderate', 'challenging', 'strenuous']);
export const seasonSchema = z.enum(['spring', 'summer', 'autumn', 'winter']);
export const languageCodeSchema = z.string().regex(/^[a-z]{2}$/, 'ISO 639-1 code');
export const countryCodeSchema = z.string().regex(/^[A-Z]{2}$/, 'ISO 3166-1 alpha-2 code');
export const emailSchema = z.email().max(254);
export const phoneSchema = z
  .string()
  .regex(/^\+[1-9]\d{6,14}$/, 'Use the country code and number, e.g. +9779812345678');

/** Spaces, control characters and line separators: browsers strip or reinterpret them in URLs. */
export function hasControlOrSpace(value: string): boolean {
  for (const ch of value) {
    const n = ch.codePointAt(0) ?? 0;
    if (n <= 0x20 || (n >= 0x7f && n <= 0x9f) || n === 0x2028 || n === 0x2029) return true;
  }
  return false;
}

/** A path inside this site: starts with one `/`, no backslash, no whitespace or controls. */
export function isInternalPath(value: string): boolean {
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return false;
  if (hasControlOrSpace(value)) return false;
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith('//') || decoded.includes('\\') || hasControlOrSpace(decoded)) {
      return false;
    }
  } catch {
    return false;
  }
  return new URL(value, 'https://internal.invalid').origin === 'https://internal.invalid';
}

/** An absolute https URL without credentials. */
export function isHttpsUrl(value: string): boolean {
  if (hasControlOrSpace(value)) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && u.username === '' && u.password === '' && u.hostname !== '';
  } catch {
    return false;
  }
}

export const internalPathSchema = z
  .string()
  .max(300)
  .refine(isInternalPath, 'Must be a path on this site');
export const httpsUrlSchema = z.string().max(500).refine(isHttpsUrl, 'Must be an https:// address');
/** https or an internal path. javascript:, data: and every other scheme are rejected. */
export const safeUrlSchema = z
  .string()
  .max(500)
  .refine((v) => isInternalPath(v) || isHttpsUrl(v), 'Must be https:// or a path on this site');

/**
 * Why `text` is not allowed as rich text, or null. Allowed: paragraphs, `##`
 * and `###` headings, bold, italic, bulleted and numbered lists, links to
 * https:, mailto: or a path on this site. The renderer allowlists the same set.
 */
export function richTextProblem(text: string): string | null {
  if (/<[a-zA-Z/!?]/.test(text)) return 'HTML is not allowed';
  if (/!\[/.test(text)) return 'Images are not allowed in text; use the image fields';
  if (/^\s*(```|~~~)/m.test(text)) return 'Code blocks are not allowed';
  if (/^\s{0,3}#(?!#)/m.test(text)) return 'Use ## or ### for headings';
  if (/^\s{0,3}#{4,}/m.test(text)) return 'Use ## or ### for headings';
  for (const m of text.matchAll(/\]\(\s*([^)\s]*)/g)) {
    const target = m[1] ?? '';
    const ok =
      isHttpsUrl(target) || isInternalPath(target) || /^mailto:[^\s@]+@[^\s@]+$/i.test(target);
    if (!ok) return 'Links must be https://, mailto: or a path on this site';
  }
  return null;
}

export const richTextSchema = (max: number, min = 0) =>
  z
    .string()
    .min(min)
    .max(max)
    .superRefine((text, ctx) => {
      const problem = richTextProblem(text);
      if (problem) ctx.addIssue({ code: 'custom', message: problem });
    });

/** Lists whose items must be unique. */
export const uniqueArray = <T extends z.ZodType>(item: T, min: number, max: number) =>
  z
    .array(item)
    .min(min)
    .max(max)
    .refine((xs) => new Set(xs.map((x) => JSON.stringify(x))).size === xs.length, 'No duplicates');

/** `{ min, max }` with min ≤ max, reported on `max`. */
export const rangeSchema = (lo: number, hi: number) =>
  z
    .object({ min: z.number().int().min(lo).max(hi), max: z.number().int().min(lo).max(hi) })
    .refine((r) => r.min <= r.max, { message: 'Must be at least the minimum', path: ['max'] });

export const imageRefSchema = z.object({
  mediaId: uuidSchema,
  alt: z.string().trim().min(5, 'Describe the image in a few words').max(200),
});
export const creditSchema = z.object({
  author: z.string().min(1).max(100),
  license: z.string().min(1).max(60),
  licenseUrl: httpsUrlSchema.optional(),
  sourceUrl: httpsUrlSchema.optional(),
});
export const publicImageSchema = z.object({
  url: z.string().min(1),
  alt: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  blurDataUrl: z.string().nullable().optional(),
  credit: creditSchema.nullable().optional(),
});
export const seoSchema = z.object({
  title: z.string().max(60).optional(),
  description: z.string().max(160).optional(),
  ogImageId: uuidSchema.nullable().optional(),
});
export const linkSchema = z.object({
  label: z.string().trim().min(2).max(30),
  href: safeUrlSchema,
});

export const problemCodeSchema = z.enum([
  'unauthorized',
  'invalid_credentials',
  'invalid_mfa_code',
  'session_expired',
  'reauth_required',
  'forbidden',
  'not_found',
  'validation',
  'unpublished_dependency',
  'version_conflict',
  'in_use',
  'slug_taken',
  'sold_out',
  'not_enough_seats',
  'quote_expired',
  'departure_cancelled',
  'invalid_state',
  'idempotency_mismatch',
  'rate_limited',
  'payload_too_large',
  'server',
]);
export const fieldErrorSchema = z.object({
  path: z.string(),
  code: z.string(),
  message: z.string(),
});
export const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  code: problemCodeSchema,
  detail: z.string().optional(),
  fields: z.array(fieldErrorSchema).optional(),
  requestId: z.string(),
  retryAfter: z.number().int().min(1).optional(),
  captchaRequired: z.boolean().optional(),
  current: z.unknown().optional(),
});

export const pageMetaSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(100),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
});
export const pageOf = <T extends z.ZodType>(item: T) =>
  pageMetaSchema.extend({ items: z.array(item) });

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().min(1).max(100).optional(),
  sort: z.string().max(40).optional(),
});

export const adminMetaShape = {
  id: uuidSchema,
  status: contentStatusSchema,
  version: versionSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  publishedAt: timestampSchema.nullable().optional(),
  createdBy: z.string().nullable().optional(),
  updatedBy: z.string().nullable().optional(),
};

export type Uuid = z.infer<typeof uuidSchema>;
export type Slug = z.infer<typeof slugSchema>;
export type Money = z.infer<typeof moneySchema>;
export type Currency = z.infer<typeof currencySchema>;
export type ContentStatus = z.infer<typeof contentStatusSchema>;
export type StatusAction = z.infer<typeof statusActionSchema>;
export type Difficulty = z.infer<typeof difficultySchema>;
export type Season = z.infer<typeof seasonSchema>;
export type ImageRef = z.infer<typeof imageRefSchema>;
export type Credit = z.infer<typeof creditSchema>;
export type PublicImage = z.infer<typeof publicImageSchema>;
export type Seo = z.infer<typeof seoSchema>;
export type Link = z.infer<typeof linkSchema>;
export type ProblemCode = z.infer<typeof problemCodeSchema>;
export type FieldError = z.infer<typeof fieldErrorSchema>;
export type Problem = z.infer<typeof problemSchema>;
export type PageMeta = z.infer<typeof pageMetaSchema>;
export type Page<T> = PageMeta & { items: T[] };
export type ListQuery = z.infer<typeof listQuerySchema>;
