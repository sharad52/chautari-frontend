import { z } from 'zod';
import { difficulties } from '@/types/domain';

/**
 * Schemas of the old sample-data catalog, still used to read the demo booking
 * draft. The backend contract's schemas are in src/lib/schemas.
 */

export const moneySchema = z.object({
  amount: z.number().int(),
  currency: z.enum(['NPR', 'USD']),
});

export const regionSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  summary: z.string(),
});

export const routeDaySchema = z.object({
  day: z.number().int(),
  title: z.string(),
  description: z.string(),
  from: z.string(),
  to: z.string(),
  altitudeM: z.number(),
  walkingHours: z.number().optional(),
  coords: z.tuple([z.number(), z.number()]),
});

export const destinationSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  regionId: z.string(),
  summary: z.string(),
  overview: z.string(),
  difficulty: z.enum(difficulties),
  typicalDays: z.object({ min: z.number().int(), max: z.number().int() }),
  maxAltitudeM: z.number(),
  bestSeasons: z.array(z.enum(['spring', 'summer', 'autumn', 'winter'])),
  startPoint: z.string(),
  endPoint: z.string(),
  route: z.array(routeDaySchema),
  fromPrice: moneySchema.nullable(),
  popularity: z.number(),
});

export const agencySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  about: z.string(),
  basedIn: z.string(),
  contactNote: z.string(),
  isSample: z.literal(true),
});

export const guideSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  bio: z.string(),
  languages: z.array(z.string()),
  destinationIds: z.array(z.string()),
  yearsExperience: z.number().int(),
  agencyId: z.string().nullable(),
  isSample: z.literal(true),
});

export const packageSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  destinationId: z.string(),
  agencyId: z.string(),
  guideId: z.string().nullable(),
  durationDays: z.number().int(),
  pricePerPerson: moneySchema,
  groupSize: z.object({ min: z.number().int(), max: z.number().int() }),
  included: z.array(z.string()),
  notIncluded: z.array(z.string()),
  itinerary: z.array(routeDaySchema),
});

export const departureSchema = z.object({
  id: z.string(),
  packageId: z.string(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  seatsTotal: z.number().int(),
  seatsLeft: z.number().int(),
  status: z.enum(['open', 'sold_out', 'cancelled']),
});

export const packageSummarySchema = packageSchema.extend({
  agency: agencySchema,
  guide: guideSchema.nullable(),
  nextDeparture: departureSchema.nullable(),
});

export const destinationDetailSchema = destinationSchema.extend({
  region: regionSchema,
  packages: z.array(packageSummarySchema),
  guides: z.array(guideSchema),
});

export const packageDetailSchema = packageSchema.extend({
  agency: agencySchema,
  guide: guideSchema.nullable(),
  destination: destinationSchema,
  region: regionSchema,
  departures: z.array(departureSchema),
});

export const guideDetailSchema = guideSchema.extend({
  agency: agencySchema.nullable(),
  destinations: z.array(destinationSchema),
  packages: z.array(packageSummarySchema),
});

export const bookingSchema = z.object({
  bookingNumber: z.string(),
  packageId: z.string(),
  departureId: z.string(),
  packageSlug: z.string(),
  packageTitle: z.string(),
  departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  people: z.number().int(),
  total: moneySchema,
  contact: z.object({
    name: z.string(),
    email: z.string(),
    phone: z.string(),
    nationality: z.string(),
    note: z.string().optional(),
  }),
  status: z.enum(['pending_confirmation', 'confirmed', 'declined', 'cancelled']),
  createdAt: z.string(),
  isDemo: z.boolean(),
});

/** Error body from the backend: { "code": "sold_out", "message": "...", "fields": {...} } */
export const errorBodySchema = z.object({
  code: z.string(),
  message: z.string().optional(),
  fields: z.record(z.string(), z.string()).optional(),
});
