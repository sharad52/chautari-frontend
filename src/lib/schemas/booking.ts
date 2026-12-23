import { z } from 'zod';
import {
  countryCodeSchema,
  dateOnlySchema,
  emailSchema,
  moneySchema,
  pageOf,
  phoneSchema,
  slugSchema,
  timestampSchema,
  uuidSchema,
  versionSchema,
} from './common';

/**
 * Quotes, bookings and payments. Requests from the client are strict objects
 * with no price fields: prices and totals come only from the server.
 */

export const bookingNumberSchema = z.string().regex(/^HST-[A-HJ-NP-Z2-9]{6}$/);

export const quoteRequestSchema = z.strictObject({
  packageId: uuidSchema,
  departureId: uuidSchema,
  people: z.number().int().min(1).max(30),
});
export const quoteSchema = z.object({
  id: uuidSchema,
  packageId: uuidSchema,
  departureId: uuidSchema,
  people: z.number().int(),
  pricePerPerson: moneySchema,
  total: moneySchema,
  expiresAt: timestampSchema,
});

export const leadTravellerSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: emailSchema,
  phone: phoneSchema,
  country: countryCodeSchema,
});
export const createBookingRequestSchema = z.strictObject({
  quoteId: uuidSchema,
  leadTraveller: leadTravellerSchema,
  note: z.string().max(1000).optional(),
});

export const bookingStatusSchema = z.enum([
  'pending_payment',
  'pending_confirmation',
  'confirmed',
  'cancellation_requested',
  'cancelled',
  'declined',
  'expired',
]);
export const paymentStatusValueSchema = z.enum([
  'initiated',
  'pending',
  'succeeded',
  'failed',
  'cancelled',
  'refunded',
]);
export const paymentStatusSchema = z.object({
  id: uuidSchema,
  status: paymentStatusValueSchema,
  amount: moneySchema,
  verifiedAt: timestampSchema.nullable().optional(),
  failureCode: z.string().nullable().optional(),
});

export const bookingSchema = z.object({
  id: uuidSchema,
  bookingNumber: bookingNumberSchema,
  packageId: uuidSchema,
  departureId: uuidSchema,
  snapshot: z.object({
    packageSlug: slugSchema,
    packageTitle: z.string(),
    departureDate: dateOnlySchema,
    pricePerPerson: moneySchema,
  }),
  people: z.number().int().min(1),
  leadTraveller: leadTravellerSchema,
  note: z.string().optional(),
  total: moneySchema,
  amountPaid: moneySchema,
  status: bookingStatusSchema,
  holdExpiresAt: timestampSchema.nullable().optional(),
  cancellationRequest: z
    .object({ reason: z.string(), requestedAt: timestampSchema })
    .nullable()
    .optional(),
  payments: z.array(paymentStatusSchema),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  version: versionSchema,
});
export const bookingPageSchema = pageOf(bookingSchema);
export const cancellationRequestInputSchema = z.object({ reason: z.string().trim().max(500) });

export const adminBookingSchema = bookingSchema.extend({
  visitorId: uuidSchema,
  allowedTransitions: z.array(bookingStatusSchema),
});
export const adminBookingPageSchema = pageOf(adminBookingSchema);
export const bookingStatusChangeSchema = z.object({
  to: bookingStatusSchema,
  reason: z.string().trim().max(500).optional(),
  version: versionSchema,
});

export const createPaymentRequestSchema = z.strictObject({ bookingNumber: bookingNumberSchema });
export const paymentStartSchema = z.object({
  paymentId: uuidSchema,
  redirectUrl: z.string().min(1),
  expiresAt: timestampSchema,
});
export const paymentSchema = paymentStatusSchema.extend({
  bookingId: uuidSchema,
  bookingNumber: bookingNumberSchema,
  provider: z.string(),
  providerReference: z.string().nullable().optional(),
  createdAt: timestampSchema,
});
export const paymentPageSchema = pageOf(paymentSchema);

export type QuoteRequest = z.infer<typeof quoteRequestSchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type LeadTraveller = z.infer<typeof leadTravellerSchema>;
export type CreateBookingRequest = z.infer<typeof createBookingRequestSchema>;
export type BookingStatus = z.infer<typeof bookingStatusSchema>;
export type Booking = z.infer<typeof bookingSchema>;
export type AdminBooking = z.infer<typeof adminBookingSchema>;
export type BookingStatusChange = z.infer<typeof bookingStatusChangeSchema>;
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;
export type PaymentStart = z.infer<typeof paymentStartSchema>;
export type Payment = z.infer<typeof paymentSchema>;
export type PaymentStatusValue = z.infer<typeof paymentStatusValueSchema>;
export type CreatePaymentRequest = z.infer<typeof createPaymentRequestSchema>;
export type CancellationRequestInput = z.infer<typeof cancellationRequestInputSchema>;
