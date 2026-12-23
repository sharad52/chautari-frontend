import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  bookingNumberSchema,
  bookingStatusChangeSchema,
  bookingStatusSchema,
  cancellationRequestInputSchema,
  createBookingRequestSchema,
  createPaymentRequestSchema,
  paymentStatusValueSchema,
  quoteRequestSchema,
  uuidSchema,
  type AdminBooking,
  type AdminVisitorDetail,
  type AdminVisitorSummary,
  type Booking,
  type BookingStatus,
  type LeadTraveller,
  type Money,
  type Payment,
  type PaymentStatus,
  type PaymentStatusValue,
} from '@/lib/schemas';
import { BackendError } from '../errors';
import type {
  AdminSalesApi,
  BookingsApi,
  MockCheckout,
  MockCheckoutOutcome,
  PaymentsApi,
} from '../types';
import { paginate, parseOr422 } from './collection';
import { newUuid, type Random } from './ids';
import type {
  AdminRecord,
  AuthStore,
  DepartureRecord,
  SessionRecord,
  VisitorRecord,
} from './store';

const MIN = 60_000;

/** From docs/architecture/auth-and-admin.md §7 and plan decision G5. */
export const BOOKING_TIMES = {
  quote: 15 * MIN,
  /** After the quote's expiry, this long to pay before the seats go back. */
  payment: 15 * MIN,
} as const;

const NUMBER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface QuoteRecord {
  id: string;
  visitorId: string;
  packageId: string;
  departureId: string;
  people: number;
  pricePerPerson: Money;
  total: Money;
  expiresAt: number;
  bookingId: string | null;
}

interface BookingRecord {
  id: string;
  bookingNumber: string;
  visitorId: string;
  quoteId: string;
  packageId: string;
  departureId: string;
  snapshot: Booking['snapshot'];
  people: number;
  leadTraveller: LeadTraveller;
  note?: string;
  total: Money;
  amountPaid: Money;
  status: BookingStatus;
  /** Whether this booking's seats count as held or booked on the departure. */
  seats: 'held' | 'booked' | 'none';
  holdExpiresAt: number | null;
  cancellationRequest: { reason: string; requestedAt: string } | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

interface PaymentRecord {
  id: string;
  bookingId: string;
  provider: 'mock';
  providerReference: string | null;
  amount: Money;
  status: PaymentStatusValue;
  failureCode: string | null;
  createdAt: string;
  verifiedAt: string | null;
  expiresAt: number;
  /** Return redirects seen. Recorded only: they never change the status. */
  returns: number;
}

interface IdempotencyRecord {
  bodyHash: string;
  resultId: string;
}

export interface SalesState {
  quotes: Map<string, QuoteRecord>;
  bookings: Map<string, BookingRecord>;
  payments: Map<string, PaymentRecord>;
  idempotency: Map<string, IdempotencyRecord>;
}

/** What the bookings module needs from packages: only what pricing and rules use. */
export interface BookablePackage {
  id: string;
  slug: string;
  title: string;
  pricePerPerson: Money;
  groupSize: { min: number; max: number };
}

export interface BookingDeps {
  sales: SalesState;
  store: AuthStore;
  departures: Map<string, DepartureRecord>;
  /** A package that is published and on a published destination, else undefined. */
  livePackage: (id: string) => BookablePackage | undefined;
  now: () => Date;
  today: () => string;
  random: Random;
  requireVisitor: (token: string) => VisitorRecord;
  requireAdmin: (token: string) => { session: SessionRecord; admin: AdminRecord };
  revokeSessionsOf: (kind: 'visitor', userId: string) => void;
}

const notFound = () => new BackendError(404, 'not_found');
const invalidState = () => new BackendError(409, 'invalid_state');
const fieldError = (path: string, code: string, message: string) =>
  new BackendError(422, 'validation', { fields: [{ path, code, message }] });

/** Admin moves, from the status table in auth-and-admin.md §7. */
const ADMIN_MOVES: Partial<Record<BookingStatus, BookingStatus[]>> = {
  pending_confirmation: ['confirmed', 'declined'],
  confirmed: ['cancelled'],
  cancellation_requested: ['cancelled', 'confirmed'],
};

/** Stable JSON (sorted keys), hashed, to compare idempotent request bodies. */
function bodyHash(value: unknown): string {
  const stable = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(stable)
      : v !== null && typeof v === 'object'
        ? Object.fromEntries(
            Object.entries(v as Record<string, unknown>)
              .filter(([, x]) => x !== undefined)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([k, x]) => [k, stable(x)]),
          )
        : v;
  return createHash('sha256')
    .update(JSON.stringify(stable(value)))
    .digest('hex');
}

const normalise = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const matchesWords = (q: string | undefined, hay: string) => {
  if (!q) return true;
  const text = normalise(hay);
  return normalise(q)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => text.includes(w));
};

const keySchema = z.uuid();
const bookingStatusFilter = bookingStatusSchema.optional();

/**
 * Quotes, bookings, payments and the admin sales screens, in memory. The same
 * rules as the real backend: prices only from the package, seats held while a
 * booking waits for payment, idempotent creates, payment status only from the
 * (simulated) provider, and 404 for another visitor's booking.
 */
export function createMockBookings(deps: BookingDeps) {
  const { sales, departures, now, random } = deps;
  const ms = () => now().getTime();
  const iso = (t: number) => new Date(t).toISOString();

  // ---------------------------------------------------------------- seats and expiry

  function seatsLeft(d: DepartureRecord): number {
    return Math.max(0, d.seatsTotal - d.seatsBooked - d.seatsHeld);
  }

  function moveSeats(b: BookingRecord, to: BookingRecord['seats']): void {
    const d = departures.get(b.departureId);
    if (d && b.seats !== to) {
      if (b.seats === 'held') d.seatsHeld = Math.max(0, d.seatsHeld - b.people);
      if (b.seats === 'booked') d.seatsBooked = Math.max(0, d.seatsBooked - b.people);
      if (to === 'held') d.seatsHeld += b.people;
      if (to === 'booked') d.seatsBooked += b.people;
    }
    b.seats = to;
  }

  function touch(b: BookingRecord): void {
    b.version += 1;
    b.updatedAt = now().toISOString();
  }

  /** Lapsed holds become `expired` and give their seats back; stale checkouts end. */
  function sweep(): void {
    const t = ms();
    for (const p of sales.payments.values()) {
      if (p.status === 'initiated' && p.expiresAt <= t) {
        p.status = 'cancelled';
        p.failureCode = 'expired';
      }
    }
    for (const b of sales.bookings.values()) {
      if (b.status === 'pending_payment' && b.holdExpiresAt !== null && b.holdExpiresAt <= t) {
        b.status = 'expired';
        moveSeats(b, 'none');
        touch(b);
        for (const p of paymentsOf(b.id)) {
          if (p.status === 'initiated') {
            p.status = 'cancelled';
            p.failureCode = 'expired';
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------- projections

  const paymentsOf = (bookingId: string) =>
    [...sales.payments.values()]
      .filter((p) => p.bookingId === bookingId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const paymentStatus = (p: PaymentRecord): PaymentStatus => ({
    id: p.id,
    status: p.status,
    amount: { ...p.amount },
    verifiedAt: p.verifiedAt,
    failureCode: p.failureCode,
  });

  function toBooking(b: BookingRecord): Booking {
    return structuredClone({
      id: b.id,
      bookingNumber: b.bookingNumber,
      packageId: b.packageId,
      departureId: b.departureId,
      snapshot: b.snapshot,
      people: b.people,
      leadTraveller: b.leadTraveller,
      ...(b.note ? { note: b.note } : {}),
      total: b.total,
      amountPaid: b.amountPaid,
      status: b.status,
      holdExpiresAt: b.holdExpiresAt === null ? null : iso(b.holdExpiresAt),
      cancellationRequest: b.cancellationRequest,
      payments: paymentsOf(b.id).map(paymentStatus),
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
      version: b.version,
    });
  }

  const toAdminBooking = (b: BookingRecord): AdminBooking => ({
    ...toBooking(b),
    visitorId: b.visitorId,
    allowedTransitions: [...(ADMIN_MOVES[b.status] ?? [])],
  });

  function toPayment(p: PaymentRecord): Payment {
    const b = sales.bookings.get(p.bookingId);
    return {
      ...paymentStatus(p),
      bookingId: p.bookingId,
      bookingNumber: b?.bookingNumber ?? '',
      provider: p.provider,
      providerReference: p.providerReference,
      createdAt: p.createdAt,
    };
  }

  // ---------------------------------------------------------------- lookups

  function ownBooking(visitorId: string, bookingNumber: unknown): BookingRecord {
    const number = bookingNumberSchema.safeParse(bookingNumber);
    if (!number.success) throw notFound();
    const b = [...sales.bookings.values()].find((x) => x.bookingNumber === number.data);
    // Someone else's booking looks exactly like one that does not exist.
    if (!b || b.visitorId !== visitorId) throw notFound();
    return b;
  }

  function newBookingNumber(): string {
    for (;;) {
      const chars = [...random(6)].map((x) => NUMBER_ALPHABET[x % 32] ?? 'A').join('');
      const number = `HST-${chars}`;
      if (![...sales.bookings.values()].some((b) => b.bookingNumber === number)) return number;
    }
  }

  /** The departure as visitors may book it, with the same rules as the booking form. */
  function checkBookable(
    pkg: BookablePackage,
    departureId: string,
    people: number,
  ): DepartureRecord {
    const d = departures.get(departureId);
    if (!d || d.packageId !== pkg.id) {
      throw fieldError('departureId', 'not_found', 'This date is not one of the package’s dates');
    }
    if (d.status === 'cancelled') throw new BackendError(409, 'departure_cancelled');
    if (d.startDate <= deps.today()) {
      throw fieldError('departureId', 'past_departure', 'This date has already started');
    }
    const left = d.status === 'closed' ? 0 : seatsLeft(d);
    if (left === 0) throw new BackendError(409, 'sold_out');
    if (people > pkg.groupSize.max) {
      throw fieldError('people', 'above_group_maximum', 'Too many people for this package');
    }
    if (people > left) throw new BackendError(409, 'not_enough_seats');
    // A small party may join a date others have already filled to the minimum.
    const smallest = Math.max(1, pkg.groupSize.min - (d.seatsTotal - left));
    if (people < smallest) {
      throw fieldError('people', 'below_group_minimum', 'Not enough people for this date');
    }
    return d;
  }

  /** Runs `create` once per key and body; replays answer with the first result. */
  function idempotent(
    scope: string,
    key: unknown,
    body: unknown,
    create: () => string,
  ): { id: string; replayed: boolean } {
    const parsedKey = keySchema.safeParse(key);
    if (!parsedKey.success) {
      throw fieldError('Idempotency-Key', 'invalid', 'A UUID Idempotency-Key is required');
    }
    const storeKey = `${scope}:${parsedKey.data}`;
    const hash = bodyHash(body);
    const seen = sales.idempotency.get(storeKey);
    if (seen) {
      if (seen.bodyHash !== hash) throw new BackendError(409, 'idempotency_mismatch');
      return { id: seen.resultId, replayed: true };
    }
    const id = create();
    sales.idempotency.set(storeKey, { bodyHash: hash, resultId: id });
    return { id, replayed: false };
  }

  // ---------------------------------------------------------------- visitor: bookings

  const bookings: BookingsApi = {
    async quote(token, input) {
      sweep();
      const visitor = deps.requireVisitor(token);
      const data = parseOr422(quoteRequestSchema, input);
      const pkg = deps.livePackage(data.packageId);
      if (!pkg) throw notFound();
      checkBookable(pkg, data.departureId, data.people);
      const quote: QuoteRecord = {
        id: newUuid(random),
        visitorId: visitor.id,
        packageId: pkg.id,
        departureId: data.departureId,
        people: data.people,
        pricePerPerson: { ...pkg.pricePerPerson },
        total: {
          amount: pkg.pricePerPerson.amount * data.people,
          currency: pkg.pricePerPerson.currency,
        },
        expiresAt: ms() + BOOKING_TIMES.quote,
        bookingId: null,
      };
      sales.quotes.set(quote.id, quote);
      return {
        id: quote.id,
        packageId: quote.packageId,
        departureId: quote.departureId,
        people: quote.people,
        pricePerPerson: { ...quote.pricePerPerson },
        total: { ...quote.total },
        expiresAt: iso(quote.expiresAt),
      };
    },

    async create(token, input, idempotencyKey) {
      sweep();
      const visitor = deps.requireVisitor(token);
      const data = parseOr422(createBookingRequestSchema, input);
      const { id } = idempotent(`booking:${visitor.id}`, idempotencyKey, data, () => {
        const quote = sales.quotes.get(data.quoteId);
        if (!quote || quote.visitorId !== visitor.id) throw notFound();
        // A quote makes one booking, and only while it is valid.
        if (quote.bookingId !== null || quote.expiresAt <= ms()) {
          throw new BackendError(409, 'quote_expired');
        }
        const pkg = deps.livePackage(quote.packageId);
        if (!pkg) throw notFound();
        const departure = checkBookable(pkg, quote.departureId, quote.people);
        const at = now().toISOString();
        const booking: BookingRecord = {
          id: newUuid(random),
          bookingNumber: newBookingNumber(),
          visitorId: visitor.id,
          quoteId: quote.id,
          packageId: pkg.id,
          departureId: departure.id,
          snapshot: {
            packageSlug: pkg.slug,
            packageTitle: pkg.title,
            departureDate: departure.startDate,
            pricePerPerson: { ...quote.pricePerPerson },
          },
          people: quote.people,
          leadTraveller: { ...data.leadTraveller },
          ...(data.note?.trim() ? { note: data.note.trim() } : {}),
          total: { ...quote.total },
          amountPaid: { amount: 0, currency: quote.total.currency },
          status: 'pending_payment',
          seats: 'none',
          holdExpiresAt: quote.expiresAt + BOOKING_TIMES.payment,
          cancellationRequest: null,
          createdAt: at,
          updatedAt: at,
          version: 1,
        };
        sales.bookings.set(booking.id, booking);
        moveSeats(booking, 'held');
        quote.bookingId = booking.id;
        return booking.id;
      });
      const booking = sales.bookings.get(id);
      if (!booking) throw notFound();
      return toBooking(booking);
    },

    async listMine(token, query) {
      sweep();
      const visitor = deps.requireVisitor(token);
      const sort = query.sort ?? '-createdAt';
      if (sort !== '-createdAt' && sort !== 'departureDate') {
        throw fieldError('sort', 'invalid_value', 'Unknown sort');
      }
      const mine = [...sales.bookings.values()]
        .filter((b) => b.visitorId === visitor.id)
        .sort((a, b) =>
          sort === 'departureDate'
            ? a.snapshot.departureDate.localeCompare(b.snapshot.departureDate) ||
              b.createdAt.localeCompare(a.createdAt)
            : b.createdAt.localeCompare(a.createdAt),
        );
      return paginate(mine.map(toBooking), query.page, query.pageSize);
    },

    async getMine(token, bookingNumber) {
      sweep();
      const visitor = deps.requireVisitor(token);
      return toBooking(ownBooking(visitor.id, bookingNumber));
    },

    async cancel(token, bookingNumber) {
      sweep();
      const visitor = deps.requireVisitor(token);
      const b = ownBooking(visitor.id, bookingNumber);
      if (b.status !== 'pending_payment') throw invalidState();
      if (paymentsOf(b.id).some((p) => p.status === 'pending')) {
        // The provider may still settle it: wait for its answer first.
        throw invalidState();
      }
      b.status = 'cancelled';
      moveSeats(b, 'none');
      for (const p of paymentsOf(b.id)) {
        if (p.status === 'initiated') p.status = 'cancelled';
      }
      touch(b);
      return toBooking(b);
    },

    async requestCancellation(token, bookingNumber, input) {
      sweep();
      const visitor = deps.requireVisitor(token);
      const b = ownBooking(visitor.id, bookingNumber);
      const { reason } = parseOr422(cancellationRequestInputSchema, input);
      if (b.status !== 'confirmed') throw invalidState();
      b.status = 'cancellation_requested';
      b.cancellationRequest = { reason, requestedAt: now().toISOString() };
      touch(b);
      return toBooking(b);
    },
  };

  // ---------------------------------------------------------------- visitor: payments

  const payments: PaymentsApi = {
    async start(token, input, idempotencyKey) {
      sweep();
      const visitor = deps.requireVisitor(token);
      const data = parseOr422(createPaymentRequestSchema, input);
      const booking = ownBooking(visitor.id, data.bookingNumber);
      const { id } = idempotent(`payment:${visitor.id}`, idempotencyKey, data, () => {
        if (booking.status !== 'pending_payment' || booking.holdExpiresAt === null) {
          throw invalidState();
        }
        if (paymentsOf(booking.id).some((p) => p.status === 'pending')) throw invalidState();
        // One live checkout per booking: an abandoned one is replaced.
        for (const p of paymentsOf(booking.id)) {
          if (p.status === 'initiated') p.status = 'cancelled';
        }
        const payment: PaymentRecord = {
          id: newUuid(random),
          bookingId: booking.id,
          provider: 'mock',
          providerReference: null,
          amount: { ...booking.total },
          status: 'initiated',
          failureCode: null,
          createdAt: now().toISOString(),
          verifiedAt: null,
          expiresAt: Math.min(ms() + BOOKING_TIMES.payment, booking.holdExpiresAt),
          returns: 0,
        };
        sales.payments.set(payment.id, payment);
        return payment.id;
      });
      const payment = sales.payments.get(id);
      if (!payment) throw notFound();
      if (payment.status !== 'initiated') throw invalidState();
      return {
        paymentId: payment.id,
        // The real backend answers with the provider's checkout URL.
        redirectUrl: `/mock-checkout/${payment.id}`,
        expiresAt: iso(payment.expiresAt),
      };
    },

    async recordReturn(paymentId, params) {
      sweep();
      const id = uuidSchema.safeParse(paymentId);
      const payment = id.success ? sales.payments.get(id.data) : undefined;
      if (!payment) throw notFound();
      // Recorded, never trusted: whatever `params` says, the status stays as it is.
      void params;
      payment.returns += 1;
      return paymentStatus(payment);
    },
  };

  // ---------------------------------------------------------------- the test checkout

  const mockCheckout: MockCheckout = {
    async get(paymentId) {
      sweep();
      const id = uuidSchema.safeParse(paymentId);
      const payment = id.success ? sales.payments.get(id.data) : undefined;
      const booking = payment ? sales.bookings.get(payment.bookingId) : undefined;
      if (!payment || !booking) return null;
      return {
        paymentId: payment.id,
        bookingNumber: booking.bookingNumber,
        packageTitle: booking.snapshot.packageTitle,
        amount: { ...payment.amount },
        status: payment.status,
        expiresAt: iso(payment.expiresAt),
      };
    },

    async complete(paymentId, outcome: MockCheckoutOutcome) {
      sweep();
      const id = uuidSchema.safeParse(paymentId);
      const payment = id.success ? sales.payments.get(id.data) : undefined;
      const booking = payment ? sales.bookings.get(payment.bookingId) : undefined;
      if (!payment || !booking) throw notFound();
      if (payment.status !== 'initiated' && payment.status !== 'pending') throw invalidState();
      // What a verified provider webhook would do. The amount must match the booking.
      if (outcome === 'paid') {
        if (
          payment.amount.amount !== booking.total.amount ||
          payment.amount.currency !== booking.total.currency
        ) {
          throw invalidState();
        }
        payment.status = 'succeeded';
        payment.verifiedAt = now().toISOString();
        payment.providerReference = `MOCK-${payment.id.slice(0, 8).toUpperCase()}`;
        if (booking.status === 'pending_payment') {
          booking.status = 'pending_confirmation';
          booking.amountPaid = { ...payment.amount };
          booking.holdExpiresAt = null;
          moveSeats(booking, 'booked');
          touch(booking);
        }
      } else if (outcome === 'failed') {
        payment.status = 'failed';
        payment.failureCode = 'declined';
      } else if (outcome === 'cancelled') {
        payment.status = 'cancelled';
      } else {
        payment.status = 'pending';
      }
      // Like real providers, the return address carries a status anyone can change.
      const query = new URLSearchParams({
        payment: payment.id,
        booking: booking.bookingNumber,
        status: outcome,
      });
      return { returnUrl: `/payments/return?${query.toString()}` };
    },
  };

  // ---------------------------------------------------------------- admin

  function adminBookingOr404(id: string): BookingRecord {
    const parsed = uuidSchema.safeParse(id);
    const b = parsed.success ? sales.bookings.get(parsed.data) : undefined;
    if (!b) throw notFound();
    return b;
  }

  function visitorSummary(v: VisitorRecord): AdminVisitorSummary {
    return {
      id: v.id,
      fullName: v.fullName,
      email: v.email,
      country: v.country,
      status: v.status,
      bookingCount: [...sales.bookings.values()].filter((b) => b.visitorId === v.id).length,
      createdAt: v.createdAt,
      lastLoginAt: v.lastLoginAt ?? null,
    };
  }

  const hasReauth = (session: SessionRecord) =>
    session.reauthUntil !== null && session.reauthUntil > ms();

  const sales_: AdminSalesApi = {
    bookings: {
      async list(token, query) {
        sweep();
        deps.requireAdmin(token);
        const status = bookingStatusFilter.safeParse(query.status);
        if (!status.success) throw fieldError('status', 'invalid_value', 'Unknown status');
        const sort = query.sort ?? '-createdAt';
        if (sort !== '-createdAt' && sort !== 'departureDate') {
          throw fieldError('sort', 'invalid_value', 'Unknown sort');
        }
        const found = [...sales.bookings.values()]
          .filter((b) => !status.data || b.status === status.data)
          .filter((b) => !query.packageId || b.packageId === query.packageId)
          .filter((b) => !query.departureFrom || b.snapshot.departureDate >= query.departureFrom)
          .filter((b) => !query.departureTo || b.snapshot.departureDate <= query.departureTo)
          .filter((b) =>
            matchesWords(
              query.q,
              `${b.bookingNumber} ${b.leadTraveller.fullName} ${b.leadTraveller.email}`,
            ),
          )
          .sort((a, b) =>
            sort === 'departureDate'
              ? a.snapshot.departureDate.localeCompare(b.snapshot.departureDate) ||
                b.createdAt.localeCompare(a.createdAt)
              : b.createdAt.localeCompare(a.createdAt),
          );
        return paginate(found.map(toAdminBooking), query.page, query.pageSize);
      },

      async get(token, id) {
        sweep();
        deps.requireAdmin(token);
        return toAdminBooking(adminBookingOr404(id));
      },

      async changeStatus(token, id, input) {
        sweep();
        const { session } = deps.requireAdmin(token);
        const b = adminBookingOr404(id);
        const data = parseOr422(bookingStatusChangeSchema, input);
        if (data.version !== b.version) {
          throw new BackendError(409, 'version_conflict', { current: toAdminBooking(b) });
        }
        if (!(ADMIN_MOVES[b.status] ?? []).includes(data.to)) throw invalidState();
        if (b.status === 'confirmed' && data.to === 'cancelled' && !hasReauth(session)) {
          throw new BackendError(403, 'reauth_required');
        }
        b.status = data.to;
        if (data.to === 'confirmed') b.cancellationRequest = null;
        if (data.to === 'cancelled' || data.to === 'declined') moveSeats(b, 'none');
        touch(b);
        return toAdminBooking(b);
      },
    },

    payments: {
      async list(token, query) {
        sweep();
        deps.requireAdmin(token);
        const status = paymentStatusValueSchema.optional().safeParse(query.status);
        if (!status.success) throw fieldError('status', 'invalid_value', 'Unknown status');
        if (query.sort && query.sort !== '-createdAt') {
          throw fieldError('sort', 'invalid_value', 'Unknown sort');
        }
        const found = [...sales.payments.values()]
          .filter((p) => !status.data || p.status === status.data)
          .map(toPayment)
          .filter((p) => matchesWords(query.q, `${p.bookingNumber} ${p.providerReference ?? ''}`))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        return paginate(found, query.page, query.pageSize);
      },

      async get(token, id) {
        sweep();
        deps.requireAdmin(token);
        const parsed = uuidSchema.safeParse(id);
        const p = parsed.success ? sales.payments.get(parsed.data) : undefined;
        if (!p) throw notFound();
        return toPayment(p);
      },
    },

    visitors: {
      async list(token, query) {
        deps.requireAdmin(token);
        if (query.status && query.status !== 'active' && query.status !== 'disabled') {
          throw fieldError('status', 'invalid_value', 'Unknown status');
        }
        const sort = query.sort ?? '-createdAt';
        if (sort !== '-createdAt' && sort !== 'fullName') {
          throw fieldError('sort', 'invalid_value', 'Unknown sort');
        }
        const found = [...deps.store.visitors.values()]
          .filter((v) => !query.status || v.status === query.status)
          .filter((v) => matchesWords(query.q, `${v.fullName} ${v.email}`))
          .sort((a, b) =>
            sort === 'fullName'
              ? a.fullName.localeCompare(b.fullName)
              : b.createdAt.localeCompare(a.createdAt) || a.email.localeCompare(b.email),
          )
          .map(visitorSummary);
        return paginate(found, query.page, query.pageSize);
      },

      async get(token, id): Promise<AdminVisitorDetail> {
        deps.requireAdmin(token);
        const parsed = uuidSchema.safeParse(id);
        const v = parsed.success ? deps.store.visitors.get(parsed.data) : undefined;
        if (!v) throw notFound();
        return {
          ...visitorSummary(v),
          phone: v.phone,
          bookingNumbers: [...sales.bookings.values()]
            .filter((b) => b.visitorId === v.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((b) => b.bookingNumber),
        };
      },

      async setStatus(token, id, action) {
        const { session } = deps.requireAdmin(token);
        const parsed = uuidSchema.safeParse(id);
        const v = parsed.success ? deps.store.visitors.get(parsed.data) : undefined;
        if (!v) throw notFound();
        if (action !== 'disable' && action !== 'enable') throw notFound();
        if (action === 'disable') {
          if (!hasReauth(session)) throw new BackendError(403, 'reauth_required');
          v.status = 'disabled';
          deps.revokeSessionsOf('visitor', v.id);
        } else {
          v.status = 'active';
        }
        return visitorSummary(v);
      },
    },
  };

  return { bookings, payments, sales: sales_, mockCheckout, sweep };
}

export const emptySalesState = (): SalesState => ({
  quotes: new Map(),
  bookings: new Map(),
  payments: new Map(),
  idempotency: new Map(),
});
