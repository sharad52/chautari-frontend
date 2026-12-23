import { z } from 'zod';
import { getDictionary } from '@/i18n';
import { countryCodes } from '@/lib/countries';
import { leadTravellerSchema, type LeadTraveller } from '@/lib/schemas';

/**
 * The booking step forms: what they send and how the server reads them. The
 * date form sends only package, date and number of people (no price); the
 * details form only the lead traveller and a note. The server checks both
 * again with these schemas, whatever the browser did.
 */

export type BookingField =
  'departureId' | 'people' | 'fullName' | 'email' | 'phone' | 'country' | 'note';

export type StepState =
  | { status: 'idle' }
  | {
      status: 'error';
      message?: string;
      fieldErrors: Partial<Record<BookingField, string>>;
      /** What was typed, so a failed answer keeps it. */
      values?: Partial<Record<BookingField, string>>;
      at: number;
    };

export const idleStep: StepState = { status: 'idle' };

const e = () => getDictionary('en').bookingFlow.errors;

const text = (fd: FormData, name: string) => {
  const v = fd.get(name);
  return typeof v === 'string' ? v : '';
};

/** Card numbers have 13 to 19 digits, often in groups. */
const CARD_LIKE = /(?:\d[ -]?){13,19}/;

export function looksLikeCardNumber(s: string): boolean {
  return CARD_LIKE.test(s);
}

const quoteFormSchema = z.strictObject({
  packageId: z.uuid(),
  departureId: z.uuid(),
  people: z.coerce.number().int().min(1).max(30),
});

export type QuoteFormResult =
  | { ok: true; input: z.infer<typeof quoteFormSchema> }
  | { ok: false; fieldErrors: Partial<Record<BookingField, string>> };

/** Reads only the three allowed fields; anything else in the form is ignored, never forwarded. */
export function parseQuoteForm(fd: FormData, groupMax: number): QuoteFormResult {
  const people = text(fd, 'people').trim();
  const parsed = quoteFormSchema.safeParse({
    packageId: text(fd, 'packageId'),
    departureId: text(fd, 'departureId'),
    people: people === '' ? Number.NaN : people,
  });
  if (parsed.success && parsed.data.people <= groupMax) return { ok: true, input: parsed.data };
  const fieldErrors: Partial<Record<BookingField, string>> = {};
  const bad = new Set(
    parsed.success ? ['people'] : parsed.error.issues.map((i) => String(i.path[0])),
  );
  if (bad.has('departureId') || bad.has('packageId')) fieldErrors.departureId = e().departureId;
  if (bad.has('people')) fieldErrors.people = e().people(1, groupMax);
  return { ok: false, fieldErrors };
}

export type DetailsFormResult =
  | { ok: true; traveller: LeadTraveller; note?: string }
  | {
      ok: false;
      fieldErrors: Partial<Record<BookingField, string>>;
      values: Partial<Record<BookingField, string>>;
    };

/** Phone numbers are stored as +digits: spaces, dashes and brackets typed in are dropped. */
const compactPhone = (s: string) => s.replace(/[\s().-]/g, '');

export function parseDetailsForm(fd: FormData): DetailsFormResult {
  const values = {
    fullName: text(fd, 'fullName').trim(),
    email: text(fd, 'email').trim(),
    phone: text(fd, 'phone').trim(),
    country: text(fd, 'country').trim(),
    note: text(fd, 'note').trim(),
  };
  const fieldErrors: Partial<Record<BookingField, string>> = {};
  const parsed = leadTravellerSchema.safeParse({
    fullName: values.fullName,
    email: values.email.toLowerCase(),
    phone: compactPhone(values.phone),
    country: values.country,
  });
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const f = String(issue.path[0]) as 'fullName' | 'email' | 'phone' | 'country';
      fieldErrors[f] ??= e()[f];
    }
  }
  if (values.country && !countryCodes.includes(values.country)) fieldErrors.country = e().country;
  if (values.note.length > 1000) fieldErrors.note = e().note;
  else if (looksLikeCardNumber(values.note)) fieldErrors.note = e().noteCard;

  if (!parsed.success || Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors, values };
  }
  return { ok: true, traveller: parsed.data, ...(values.note ? { note: values.note } : {}) };
}

/** Notices the booking page may show, named in its URL (`?notice=`). Nothing personal. */
export const bookingNotices = [
  'renewed',
  'sold_out',
  'not_enough_seats',
  'departure_cancelled',
  'expired',
  'stale',
  'gone',
] as const;
export type BookingNotice = (typeof bookingNotices)[number];

export const parseNotice = (v: unknown): BookingNotice | null =>
  typeof v === 'string' && (bookingNotices as readonly string[]).includes(v)
    ? (v as BookingNotice)
    : null;

export type BookingStep = 'date' | 'details' | 'review';
export const parseStep = (v: unknown): BookingStep =>
  v === 'details' || v === 'review' ? v : 'date';

/** The answer to Cancel or Ask to cancel on a booking's page. */
export type BookingActionState =
  | { status: 'idle' }
  | { status: 'error'; message?: string; fieldError?: string; reason?: string; at: number };

export const idleBookingAction: BookingActionState = { status: 'idle' };

/** The reason for asking to cancel: 3 to 500 characters, and never a card number. */
export function parseCancellationReason(
  fd: FormData,
): { ok: true; reason: string } | { ok: false; error: string; reason: string } {
  const m = getDictionary('en').bookingFlow.mine.errors;
  const reason = text(fd, 'reason').trim();
  if (reason.length < 3) return { ok: false, error: m.reason, reason };
  if (reason.length > 500) return { ok: false, error: m.reasonLong, reason };
  if (looksLikeCardNumber(reason)) return { ok: false, error: m.reasonCard, reason };
  return { ok: true, reason };
}
