import { mediaUpdateSchema, type MediaUpdate } from '@/lib/schemas';
import { fieldErrorsOf } from './field-messages';
import { formReader } from './form-read';

export type MediaFormValues = {
  defaultAlt: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
};

export type MediaFormState =
  | { status: 'idle' }
  | { status: 'saved'; at: number }
  | { status: 'invalid'; values: MediaFormValues; fieldErrors: Record<string, string>; at: number }
  | { status: 'error'; message: string; at: number };

/**
 * Reads the alt text and credit. An all-empty credit is "no credit"; a
 * partial one is checked, so a credit always names an author and a licence,
 * and its links are https only.
 */
export function parseMediaForm(
  fd: FormData,
  version: number,
): {
  values: MediaFormValues;
  result: { ok: true; input: MediaUpdate } | { ok: false; fieldErrors: Record<string, string> };
} {
  const { str } = formReader(fd);
  const v: MediaFormValues = {
    defaultAlt: str('defaultAlt'),
    author: str('credit.author').trim(),
    license: str('credit.license').trim(),
    licenseUrl: str('credit.licenseUrl').trim(),
    sourceUrl: str('credit.sourceUrl').trim(),
  };
  const hasCredit = Boolean(v.author || v.license || v.licenseUrl || v.sourceUrl);
  const parsed = mediaUpdateSchema.safeParse({
    version,
    defaultAlt: v.defaultAlt,
    credit: hasCredit
      ? {
          author: v.author,
          license: v.license,
          ...(v.licenseUrl ? { licenseUrl: v.licenseUrl } : {}),
          ...(v.sourceUrl ? { sourceUrl: v.sourceUrl } : {}),
        }
      : null,
  });
  if (parsed.success) return { values: v, result: { ok: true, input: parsed.data } };
  return { values: v, result: { ok: false, fieldErrors: fieldErrorsOf(parsed.error.issues) } };
}
