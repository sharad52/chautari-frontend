import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDictionary } from '@/i18n';
import type { SalesActionState } from '@/lib/admin/sales-state';
import { addDays, todayInNepal } from '@/lib/dates';
import { parseListParams, type ListParams, type ListSpec } from '@/lib/list-params';
import {
  bookingStatusSchema,
  type AdminBooking,
  type BookingStatus,
  type LeadTraveller,
  type Money,
  type PageMeta,
  type PaymentStatusValue,
} from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { assertSameOrigin } from '@/server/security/csrf';
import { requireSuperadmin } from '@/server/session/admin';
import { loadPackageOptions, type Option } from './editor-data';

/*
 * Admin bookings. The list and detail get only the fields the screens show.
 * A status change is one of the booking's allowedTransitions; the backend
 * checks the move, the version and, for cancelling a confirmed booking, a
 * fresh re-auth. Payments are read only: refunds happen at the provider.
 */

type RawParams = Record<string, string | string[] | undefined>;
const m = getDictionary('en').admin.bookings.moves;
const statusText = getDictionary('en').bookingFlow.status;

export const BOOKING_STATUSES = bookingStatusSchema.options;
export const WHEN_FILTERS = ['upcoming', 'next30', 'past'] as const;
type When = (typeof WHEN_FILTERS)[number];

export function bookingListSpec(packageIds: readonly string[]): ListSpec {
  return {
    sorts: ['createdAt', 'departureDate'],
    defaultSort: '-createdAt',
    statuses: BOOKING_STATUSES,
    filters: { package: packageIds, when: WHEN_FILTERS },
  };
}

/** The departure window for a "when" filter, in Nepal dates. */
export function departureWindow(
  when: string | undefined,
  today: string,
): { departureFrom?: string; departureTo?: string } {
  switch (when as When | undefined) {
    case 'upcoming':
      return { departureFrom: today };
    case 'next30':
      return { departureFrom: today, departureTo: addDays(today, 30) };
    case 'past':
      return { departureTo: addDays(today, -1) };
    default:
      return {};
  }
}

export type BookingRow = {
  id: string;
  bookingNumber: string;
  packageTitle: string;
  departureDate: string;
  leadName: string;
  people: number;
  total: Money;
  status: BookingStatus;
  createdAt: string;
};

export async function loadBookingList(
  token: string,
  raw: RawParams,
): Promise<{
  spec: ListSpec;
  params: ListParams;
  packages: Option[];
  page: PageMeta & { items: BookingRow[] };
}> {
  const packages = await loadPackageOptions(token);
  const spec = bookingListSpec(packages.map((p) => p.id));
  const params = parseListParams(raw, spec);
  const result = await getApi().sales.bookings.list(token, {
    page: params.page,
    pageSize: params.pageSize,
    // The backend sorts newest first, or by departure date.
    sort: params.sort.replace(/^-/, '') === 'departureDate' ? 'departureDate' : '-createdAt',
    ...(params.q ? { q: params.q } : {}),
    ...(params.status ? { status: params.status as BookingStatus } : {}),
    ...(params.filters.package ? { packageId: params.filters.package } : {}),
    ...departureWindow(params.filters.when, todayInNepal()),
  });
  return {
    spec,
    params,
    packages,
    page: {
      ...result,
      items: result.items.map((b) => ({
        id: b.id,
        bookingNumber: b.bookingNumber,
        packageTitle: b.snapshot.packageTitle,
        departureDate: b.snapshot.departureDate,
        leadName: b.leadTraveller.fullName,
        people: b.people,
        total: b.total,
        status: b.status,
        createdAt: b.createdAt,
      })),
    },
  };
}

export type BookingDetail = {
  id: string;
  version: number;
  visitorId: string;
  bookingNumber: string;
  packageId: string;
  packageTitle: string;
  packageSlug: string;
  departureDate: string;
  people: number;
  pricePerPerson: Money;
  total: Money;
  amountPaid: Money;
  leadTraveller: LeadTraveller;
  note: string | null;
  status: BookingStatus;
  holdExpiresAt: string | null;
  cancellationRequest: { reason: string; requestedAt: string } | null;
  allowedTransitions: BookingStatus[];
  payments: Array<{
    id: string;
    amount: Money;
    status: PaymentStatusValue;
    verifiedAt: string | null;
  }>;
  createdAt: string;
  updatedAt: string;
};

export function toBookingDetail(b: AdminBooking): BookingDetail {
  return {
    id: b.id,
    version: b.version,
    visitorId: b.visitorId,
    bookingNumber: b.bookingNumber,
    packageId: b.packageId,
    packageTitle: b.snapshot.packageTitle,
    packageSlug: b.snapshot.packageSlug,
    departureDate: b.snapshot.departureDate,
    people: b.people,
    pricePerPerson: b.snapshot.pricePerPerson,
    total: b.total,
    amountPaid: b.amountPaid,
    leadTraveller: b.leadTraveller,
    note: b.note ?? null,
    status: b.status,
    holdExpiresAt: b.holdExpiresAt ?? null,
    cancellationRequest: b.cancellationRequest ?? null,
    allowedTransitions: b.allowedTransitions,
    payments: b.payments.map((p) => ({
      id: p.id,
      amount: p.amount,
      status: p.status,
      verifiedAt: p.verifiedAt ?? null,
    })),
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
  };
}

/** One booking for the detail page, or null when there is no such booking. */
export async function loadBookingDetail(token: string, id: string): Promise<BookingDetail | null> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return null;
  try {
    return toBookingDetail(await getApi().sales.bookings.get(token, parsed.data));
  } catch (e) {
    if (isBackendError(e) && e.status === 404) return null;
    throw e;
  }
}

const moveSchema = z.object({
  id: z.uuid(),
  version: z.coerce.number().int().min(1),
  to: bookingStatusSchema,
  reason: z.string().trim().max(500).optional(),
});

const failed = (message: string): SalesActionState => ({
  status: 'error',
  message,
  at: Date.now(),
});

/**
 * Moves a booking to another status. Origin, the fields, the superadmin
 * session; then the move must be one the stored booking allows, and the
 * backend checks it all again.
 */
export async function runChangeBookingStatus(form: FormData): Promise<SalesActionState> {
  await assertSameOrigin();
  const reason = form.get('reason');
  const parsed = moveSchema.safeParse({
    id: form.get('id'),
    version: form.get('version'),
    to: form.get('to'),
    reason: typeof reason === 'string' && reason.trim() ? reason : undefined,
  });
  if (!parsed.success) {
    const tooLong = parsed.error.issues.some((i) => i.path[0] === 'reason');
    return failed(tooLong ? m.errors.reason : m.errors.general);
  }
  const { id, version, to } = parsed.data;
  const path = `/admin/bookings/${id}`;
  const { accessToken } = await requireSuperadmin(path);
  const api = getApi().sales.bookings;
  let saved: AdminBooking;
  try {
    const current = await api.get(accessToken, id);
    if (!current.allowedTransitions.includes(to)) return failed(m.errors.notAllowed);
    saved = await api.changeStatus(accessToken, id, {
      to,
      version,
      ...(parsed.data.reason ? { reason: parsed.data.reason } : {}),
    });
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.code === 'reauth_required') return { status: 'reauth', at: Date.now() };
    if (e.code === 'version_conflict') {
      revalidatePath(path);
      return failed(m.errors.conflict);
    }
    if (e.code === 'invalid_state') return failed(m.errors.notAllowed);
    if (e.status === 404) return failed(m.errors.gone);
    return failed(m.errors.general);
  }
  revalidatePath(path);
  revalidatePath('/admin/bookings');
  revalidatePath('/admin');
  const paidAndEnded =
    (saved.status === 'cancelled' || saved.status === 'declined') && saved.amountPaid.amount > 0;
  const label = statusText[saved.status];
  return {
    status: 'saved',
    message: paidAndEnded ? m.savedRefund(label) : m.saved(label),
    at: Date.now(),
  };
}
