import 'server-only';
import { redirect } from 'next/navigation';
import { getDictionary } from '@/i18n';
import {
  parseDetailsForm,
  parseQuoteForm,
  type BookingField,
  type BookingNotice,
  type StepState,
} from '@/lib/booking-form';
import { departureBlockReason, smallestParty } from '@/lib/booking-rules';
import { todayInNepal } from '@/lib/dates';
import { slugSchema, type PublicPackageDetail, type Quote } from '@/lib/schemas';
import { getApi, isBackendError, type BackendError } from '@/server/api';
import { serverEnv } from '@/server/env';
import { assertSameOrigin } from '@/server/security/csrf';
import { callContext } from '@/server/session/context';
import { isAuthRejection, requireVisitor, type VisitorSessionInfo } from '@/server/session/visitor';
import { readDraft, writeDraft, type BookingDraft } from './draft';
import { bookingKey } from './keys';

/*
 * The booking steps (date and group → lead traveller → review), each a Server
 * Function with the same order of checks: Origin, the slug, the visitor
 * session, the fields, then the backend. The browser sends no price: the
 * quote comes from the backend and is kept in the encrypted draft cookie.
 */

const t = () => getDictionary('en').bookingFlow;

export const bookingPath = (slug: string) => `/booking/${slug}`;
const stepPath = (slug: string, step: 'date' | 'details' | 'review', notice?: BookingNotice) => {
  const q = new URLSearchParams();
  if (step !== 'date') q.set('step', step);
  if (notice) q.set('notice', notice);
  const s = q.toString();
  return `${bookingPath(slug)}${s ? `?${s}` : ''}`;
};
export const paymentPath = (slug: string, bookingNumber: string) =>
  `${bookingPath(slug)}/pay?booking=${encodeURIComponent(bookingNumber)}`;

const failed = (
  message?: string,
  fieldErrors: Partial<Record<BookingField, string>> = {},
  values?: Partial<Record<BookingField, string>>,
): StepState => ({
  status: 'error',
  ...(message ? { message } : {}),
  fieldErrors,
  ...(values ? { values } : {}),
  at: Date.now(),
});

/** The package as the steps need it, read live (seats change as people book). */
export async function livePackage(slug: string): Promise<PublicPackageDetail | null> {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) return null;
  return getApi().public.getPackage(parsed.data);
}

export type DateOption = {
  id: string;
  startDate: string;
  seatsLeft: number;
  blocked: 'past_departure' | 'cancelled' | 'sold_out' | null;
  /** The fewest people a booking on this date needs. */
  smallest: number;
};

/** Every date, bookable ones first, with why the others cannot be chosen. */
export function dateOptions(pkg: PublicPackageDetail, today = todayInNepal()): DateOption[] {
  const options = pkg.departures.map((d) => ({
    id: d.id,
    startDate: d.startDate,
    seatsLeft: d.seatsLeft,
    blocked: departureBlockReason(d, today),
    smallest: smallestParty(d, pkg),
  }));
  return [...options.filter((o) => !o.blocked), ...options.filter((o) => o.blocked)];
}

/** When the session has ended mid-booking: log in again and come back to the same step. */
function toLogin(slug: string): never {
  redirect(`/login?returnTo=${encodeURIComponent(bookingPath(slug))}`);
}

/** A backend answer that sends the visitor back to the date step with a notice. */
function dateNotice(err: BackendError): BookingNotice | null {
  switch (err.code) {
    case 'sold_out':
    case 'not_enough_seats':
    case 'departure_cancelled':
      return err.code;
    default:
      return err.status === 404 ? 'gone' : null;
  }
}

function backendMessage(err: BackendError): string {
  if (err.status === 429) return t().errors.rateLimited;
  if (err.status >= 500) return t().errors.unavailable;
  return t().errors.general;
}

async function sessionFor(form: FormData): Promise<{
  slug: string;
  session: VisitorSessionInfo;
} | null> {
  await assertSameOrigin();
  const slug = slugSchema.safeParse(form.get('slug'));
  if (!slug.success) return null;
  return { slug: slug.data, session: await requireVisitor(bookingPath(slug.data)) };
}

async function getQuote(
  session: VisitorSessionInfo,
  input: { packageId: string; departureId: string; people: number },
): Promise<Quote> {
  return getApi().bookings.quote(session.accessToken, input, await callContext());
}

/** Step 1: date and group size → a quote from the backend → the traveller step. */
export async function runQuote(form: FormData): Promise<StepState> {
  const ctx = await sessionFor(form);
  if (!ctx) return failed(t().errors.general);
  const { slug, session } = ctx;
  const pkg = await livePackage(slug);
  if (!pkg) return failed(t().notices.gone);
  const parsed = parseQuoteForm(form, pkg.groupSize.max);
  if (!parsed.ok) return failed(undefined, parsed.fieldErrors);
  // The package in the form must be this page's package.
  if (parsed.input.packageId !== pkg.id) return failed(t().errors.general);

  let quote: Quote;
  try {
    quote = await getQuote(session, parsed.input);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (isAuthRejection(e)) toLogin(slug);
    const notice = dateNotice(e);
    if (notice) return failed(t().notices[notice]);
    if (e.status === 422) {
      const code = e.fields?.find((f) => f.path === 'people')?.code;
      if (code === 'below_group_minimum' || code === 'above_group_maximum') {
        return failed(undefined, { people: t().errors[code] });
      }
      return failed(undefined, { departureId: t().errors.departureId });
    }
    return failed(backendMessage(e));
  }
  const old = await readDraft(session.visitor.id, slug);
  await writeDraft({
    v: 1,
    visitorId: session.visitor.id,
    slug,
    quote,
    ...(old?.traveller ? { traveller: old.traveller } : {}),
    ...(old?.note ? { note: old.note } : {}),
  });
  redirect(stepPath(slug, 'details'));
}

/** Step 2: the lead traveller and a note, kept in the draft → the review step. */
export async function runDetails(form: FormData): Promise<StepState> {
  const ctx = await sessionFor(form);
  if (!ctx) return failed(t().errors.general);
  const { slug, session } = ctx;
  const draft = await readDraft(session.visitor.id, slug);
  if (!draft) redirect(stepPath(slug, 'date', 'expired'));
  const parsed = parseDetailsForm(form);
  if (!parsed.ok) return failed(undefined, parsed.fieldErrors, parsed.values);
  const { note: _old, ...rest } = draft;
  void _old;
  await writeDraft({
    ...rest,
    traveller: parsed.traveller,
    ...(parsed.note ? { note: parsed.note } : {}),
  });
  redirect(stepPath(slug, 'review'));
}

/**
 * Step 3: book. The key comes from the visitor and the quote, so a double
 * click, a refresh or a second tab books once. An ended price hold gets a
 * fresh quote to check before anything is booked.
 */
export async function runConfirm(form: FormData): Promise<StepState> {
  const ctx = await sessionFor(form);
  if (!ctx) return failed(t().errors.general);
  const { slug, session } = ctx;
  const draft = await readDraft(session.visitor.id, slug);
  if (!draft) redirect(stepPath(slug, 'date', 'expired'));
  if (draft.bookingNumber) redirect(paymentPath(slug, draft.bookingNumber));
  // The page the visitor confirmed must show the quote we hold now.
  if (form.get('quoteId') !== draft.quote.id) redirect(stepPath(slug, 'review', 'stale'));
  const traveller = draft.traveller;
  if (!traveller) redirect(stepPath(slug, 'details'));

  if (Date.parse(draft.quote.expiresAt) <= Date.now()) return renewQuote(slug, session, draft);

  const key = bookingKey(serverEnv().csrfSecret, session.visitor.id, draft.quote.id);
  let bookingNumber: string;
  try {
    const booking = await getApi().bookings.create(
      session.accessToken,
      {
        quoteId: draft.quote.id,
        leadTraveller: traveller,
        ...(draft.note ? { note: draft.note } : {}),
      },
      key,
      await callContext(),
    );
    bookingNumber = booking.bookingNumber;
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (isAuthRejection(e)) toLogin(slug);
    if (e.code === 'quote_expired') return renewQuote(slug, session, draft);
    if (e.code === 'idempotency_mismatch') return failed(t().errors.used);
    const notice = dateNotice(e);
    if (notice) redirect(stepPath(slug, 'date', notice));
    return failed(backendMessage(e));
  }
  await writeDraft({ ...draft, bookingNumber });
  redirect(paymentPath(slug, bookingNumber));
}

/** A fresh quote for the same date and group, shown again before booking. */
async function renewQuote(
  slug: string,
  session: VisitorSessionInfo,
  draft: BookingDraft,
): Promise<StepState> {
  let quote: Quote;
  try {
    quote = await getQuote(session, {
      packageId: draft.quote.packageId,
      departureId: draft.quote.departureId,
      people: draft.quote.people,
    });
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (isAuthRejection(e)) toLogin(slug);
    redirect(stepPath(slug, 'date', dateNotice(e) ?? 'expired'));
  }
  await writeDraft({ ...draft, quote });
  redirect(stepPath(slug, 'review', 'renewed'));
}
