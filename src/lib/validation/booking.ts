import { z } from 'zod';

/** Booking contact details. Deliberately no passport or payment fields. */
export const bookingContactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().trim().max(200),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/),
  nationality: z.string().trim().min(2).max(60),
  note: z.string().trim().max(1000).optional(),
});

export const createBookingSchema = z.object({
  packageSlug: z.string().regex(/^[a-z0-9-]{1,80}$/),
  departureId: z.string().min(1).max(80),
  people: z.number().int().min(1).max(50),
  contact: bookingContactSchema,
});

export const bookingNumberPattern = /^CH-[A-HJ-NP-Z2-9]{6}$/;

export const lookupBookingSchema = z.object({
  bookingNumber: z
    .string()
    .trim()
    .transform((s) => s.toUpperCase())
    .pipe(z.string().regex(bookingNumberPattern)),
  email: z.email().trim().max(200),
});

/** Zod issues → { 'contact.email': 'Invalid email address' } */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.');
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
