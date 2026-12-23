import type { z } from 'zod';
import { faqInputSchema, faqScopeSchema, type FaqInput } from '@/lib/schemas';
import { changedKeys } from './content-state';
import { fieldErrorsOf } from './field-messages';
import { formReader } from './form-read';

export type FaqScope = z.infer<typeof faqScopeSchema>;
export type FaqScopeType = FaqScope['type'];

export type FaqFormValues = {
  question: string;
  answer: string;
  category: string;
  scope: string;
  destinationId: string;
  packageId: string;
};

export const emptyFaqForm: FaqFormValues = {
  question: '',
  answer: '',
  category: 'booking',
  scope: 'general',
  destinationId: '',
  packageId: '',
};

/** The position is set on the order screen; a save keeps it, and a new FAQ goes last. */
export type FaqCarry = { position: number };
export const NEW_FAQ_CARRY: FaqCarry = { position: 999 };

export function toFaqFormValues(f: z.input<typeof faqInputSchema>): FaqFormValues {
  return {
    question: f.question,
    answer: f.answer,
    category: f.category,
    scope: f.scope.type,
    destinationId: f.scope.type === 'destination' ? f.scope.destinationId : '',
    packageId: f.scope.type === 'package' ? f.scope.packageId : '',
  };
}

export const changedFaqFields = (a: FaqFormValues, b: FaqFormValues) => changedKeys(a, b);

/** Errors on `scope.destinationId` and `scope.packageId` belong to the select the owner sees. */
const fieldOf = (path: string) => path.replace(/^scope\.(destinationId|packageId)$/, '$1');

export type FaqFormResult =
  { ok: true; input: FaqInput } | { ok: false; fieldErrors: Record<string, string> };

export function parseFaqForm(
  fd: FormData,
  carry: FaqCarry,
): { values: FaqFormValues; result: FaqFormResult } {
  const { str } = formReader(fd);
  const v: FaqFormValues = {
    question: str('question'),
    answer: str('answer'),
    category: str('category'),
    scope: str('scope'),
    destinationId: str('destinationId'),
    packageId: str('packageId'),
  };
  const scope =
    v.scope === 'destination'
      ? { type: 'destination', destinationId: v.destinationId }
      : v.scope === 'package'
        ? { type: 'package', packageId: v.packageId }
        : { type: v.scope };
  const parsed = faqInputSchema.safeParse({
    question: v.question,
    answer: v.answer,
    category: v.category,
    scope,
    position: carry.position,
  });
  if (parsed.success) return { values: v, result: { ok: true, input: parsed.data } };
  const fieldErrors = Object.fromEntries(
    Object.entries(fieldErrorsOf(parsed.error.issues)).map(([k, m]) => [fieldOf(k), m]),
  );
  return { values: v, result: { ok: false, fieldErrors } };
}

/** One place as a URL value: `general`, `destination:<id>` or `package:<id>`. */
export function scopeKey(s: FaqScope): string {
  if (s.type === 'destination') return `destination:${s.destinationId}`;
  if (s.type === 'package') return `package:${s.packageId}`;
  return 'general';
}

/** Reads a scope key from the URL; anything unknown means "everywhere". */
export function parseScopeKey(raw: string | undefined): FaqScope {
  const [type, id] = (raw ?? '').split(':');
  const parsed = faqScopeSchema.safeParse(
    type === 'destination'
      ? { type, destinationId: id }
      : type === 'package'
        ? { type, packageId: id }
        : { type: 'general' },
  );
  return parsed.success ? parsed.data : { type: 'general' };
}
