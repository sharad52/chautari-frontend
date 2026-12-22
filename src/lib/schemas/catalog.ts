import { z } from 'zod';
import {
  adminMetaShape,
  dateOnlySchema,
  difficultySchema,
  emailSchema,
  imageRefSchema,
  languageCodeSchema,
  moneySchema,
  pageOf,
  phoneSchema,
  priceSchema,
  publicImageSchema,
  rangeSchema,
  richTextSchema,
  seasonSchema,
  seoSchema,
  slugSchema,
  uniqueArray,
  uuidSchema,
  versionSchema,
} from './common';

/** Regions, routes, destinations, guides, packages and departures (openapi.yaml "catalog"). */

export const regionSchema = z.object({
  id: uuidSchema,
  slug: slugSchema,
  name: z.string().trim().min(2).max(60),
  summary: z.string().max(300),
  position: z.number().int().min(0).max(999),
});

// ---------------------------------------------------------------- routes

export const staySchema = z.enum(['teahouse', 'lodge', 'hotel', 'camp', 'none']);
export const mealSchema = z.enum(['breakfast', 'lunch', 'dinner']);

export const routeDaySchema = z.object({
  day: z.number().int().min(1).max(60),
  title: z.string().trim().min(2).max(80),
  description: z.string().max(2000),
  from: z.string().trim().min(2).max(80),
  to: z.string().trim().min(2).max(80),
  altitudeM: z.number().int().min(0).max(8849),
  walkingHours: z.number().min(0).max(14).multipleOf(0.5).nullable(),
  distanceKm: z.number().min(0).max(60).nullable(),
  stay: staySchema,
  meals: uniqueArray(mealSchema, 0, 3),
  coords: z.tuple([z.number().min(26.3).max(30.5), z.number().min(80).max(88.3)]),
});

/** Days numbered 1..n in order. The admin form renumbers on save. */
export const routeDaysSchema = z
  .array(routeDaySchema)
  .min(1)
  .max(60)
  .superRefine((days, ctx) => {
    days.forEach((d, i) => {
      if (d.day !== i + 1) {
        ctx.addIssue({ code: 'custom', message: `Should be day ${i + 1}`, path: [i, 'day'] });
      }
    });
  });

const routeShape = {
  slug: slugSchema,
  name: z.string().trim().min(2).max(80),
  destinationId: uuidSchema,
  summary: z.string().max(300).default(''),
  distanceKm: z.number().min(0).max(500).nullable().default(null),
  days: routeDaysSchema,
};
export const routeInputSchema = z.object(routeShape);
export const routeUpdateSchema = z.object({ ...routeShape, version: versionSchema });
export const adminRouteSchema = z.object({
  ...adminMetaShape,
  ...routeShape,
  durationDays: z.number().int(),
});

// ---------------------------------------------------------------- destinations

const destinationShape = {
  slug: slugSchema,
  name: z.string().trim().min(2).max(80),
  regionId: uuidSchema,
  summary: z.string().trim().min(20).max(300),
  description: richTextSchema(10_000).default(''),
  difficulty: difficultySchema,
  typicalDays: rangeSchema(1, 60),
  maxAltitudeM: z.number().int().min(0).max(8849),
  bestSeasons: uniqueArray(seasonSchema, 1, 4),
  permits: z.array(z.string().trim().min(2).max(80)).max(10).default([]),
  startPoint: z.string().trim().min(2).max(80),
  endPoint: z.string().trim().min(2).max(80),
  referenceRouteId: uuidSchema.nullable().default(null),
  coverImage: imageRefSchema.nullable().default(null),
  gallery: z.array(imageRefSchema).max(20).default([]),
  popularity: z.number().int().min(0).max(1000).default(0),
  seo: seoSchema.default({}),
};
export const destinationInputSchema = z.object(destinationShape);
export const destinationUpdateSchema = z.object({ ...destinationShape, version: versionSchema });
export const adminDestinationSchema = z.object({
  ...adminMetaShape,
  ...destinationShape,
  fromPrice: moneySchema.nullable(),
  packageCount: z.number().int().min(0),
  bookingCount: z.number().int().min(0),
});

// ---------------------------------------------------------------- guides

export const guideAvailabilitySchema = z.enum(['available', 'limited', 'unavailable']);

const guideShape = {
  slug: slugSchema,
  name: z.string().trim().min(2).max(80),
  photo: imageRefSchema.nullable().default(null),
  bio: z.string().max(2000).default(''),
  languages: uniqueArray(languageCodeSchema, 1, 10),
  yearsExperience: z.number().int().min(0).max(60),
  destinationIds: uniqueArray(uuidSchema, 0, 50).default([]),
  availability: guideAvailabilitySchema,
  availabilityNote: z.string().max(200).default(''),
  /** Admin only: never in a public response. */
  licenceNumber: z.string().trim().min(3).max(40).nullable().default(null),
  /** Admin only: never in a public response. */
  contact: z.object({ phone: phoneSchema.optional(), email: emailSchema.optional() }).default({}),
};
export const guideInputSchema = z.object(guideShape);
export const guideUpdateSchema = z.object({ ...guideShape, version: versionSchema });
export const adminGuideSchema = z.object({ ...adminMetaShape, ...guideShape });

/** Strict: a response with licenceNumber or contact fails, so neither can leak. */
export const publicGuideSchema = z.strictObject({
  id: uuidSchema,
  slug: slugSchema,
  name: z.string(),
  photo: publicImageSchema.nullable(),
  bio: z.string(),
  languages: z.array(languageCodeSchema),
  yearsExperience: z.number().int(),
  destinationIds: z.array(uuidSchema),
  availability: guideAvailabilitySchema,
  availabilityNote: z.string(),
});

// ---------------------------------------------------------------- packages and departures

const packageShape = {
  slug: slugSchema,
  title: z.string().trim().min(5).max(120),
  destinationId: uuidSchema,
  routeId: uuidSchema,
  /** The first is the lead guide. */
  guideIds: uniqueArray(uuidSchema, 0, 5).default([]),
  durationDays: z.number().int().min(1).max(60),
  pricePerPerson: priceSchema,
  groupSize: rangeSchema(1, 30),
  included: z.array(z.string().trim().min(2).max(200)).max(30).default([]),
  notIncluded: z.array(z.string().trim().min(2).max(200)).max(30).default([]),
  cancellationPolicy: richTextSchema(3000).default(''),
  coverImage: imageRefSchema.nullable().default(null),
  seo: seoSchema.default({}),
};
export const packageInputSchema = z.object(packageShape);
export const packageUpdateSchema = z.object({ ...packageShape, version: versionSchema });
export const adminPackageSchema = z.object({
  ...adminMetaShape,
  ...packageShape,
  nextDepartureDate: dateOnlySchema.nullable(),
  bookingCount: z.number().int().min(0),
});

export const departureStatusSchema = z.enum(['open', 'closed', 'cancelled']);
const departureShape = {
  startDate: dateOnlySchema,
  seatsTotal: z.number().int().min(1).max(30),
  status: departureStatusSchema.default('open'),
};
export const departureInputSchema = z.object(departureShape);
export const departureUpdateSchema = z.object({ ...departureShape, version: versionSchema });
export const adminDepartureSchema = z.object({
  id: uuidSchema,
  packageId: uuidSchema,
  startDate: dateOnlySchema,
  seatsTotal: z.number().int(),
  seatsHeld: z.number().int().min(0),
  seatsBooked: z.number().int().min(0),
  seatsLeft: z.number().int().min(0),
  status: departureStatusSchema,
  version: versionSchema,
});

/** closed departures and those with no seats left show as sold_out. */
export const publicDepartureSchema = z.object({
  id: uuidSchema,
  packageId: uuidSchema,
  startDate: dateOnlySchema,
  seatsTotal: z.number().int(),
  seatsLeft: z.number().int().min(0),
  status: z.enum(['open', 'sold_out', 'cancelled']),
});

// ---------------------------------------------------------------- public shapes

export const publicDestinationSchema = z.object({
  id: uuidSchema,
  slug: slugSchema,
  name: z.string(),
  regionId: uuidSchema,
  summary: z.string(),
  description: z.string(),
  difficulty: difficultySchema,
  typicalDays: z.object({ min: z.number().int(), max: z.number().int() }),
  maxAltitudeM: z.number().int(),
  bestSeasons: z.array(seasonSchema),
  permits: z.array(z.string()),
  startPoint: z.string(),
  endPoint: z.string(),
  /** Days of the reference route. */
  route: z.array(routeDaySchema),
  coverImage: publicImageSchema.nullable(),
  gallery: z.array(publicImageSchema),
  fromPrice: moneySchema.nullable(),
  popularity: z.number().int(),
  seo: seoSchema.optional(),
});

export const publicPackageSchema = z.object({
  id: uuidSchema,
  slug: slugSchema,
  title: z.string(),
  destinationId: uuidSchema,
  routeId: uuidSchema,
  guideIds: z.array(uuidSchema),
  durationDays: z.number().int(),
  pricePerPerson: moneySchema,
  groupSize: z.object({ min: z.number().int(), max: z.number().int() }),
  included: z.array(z.string()),
  notIncluded: z.array(z.string()),
  cancellationPolicy: z.string(),
  /** Days of the package's route. */
  itinerary: z.array(routeDaySchema),
  coverImage: publicImageSchema.nullable(),
  seo: seoSchema.optional(),
});
export const publicPackageSummarySchema = publicPackageSchema.extend({
  guides: z.array(publicGuideSchema),
  nextDeparture: publicDepartureSchema.nullable(),
});
export const publicPackageDetailSchema = publicPackageSchema.extend({
  guides: z.array(publicGuideSchema),
  destination: publicDestinationSchema,
  region: regionSchema,
  departures: z.array(publicDepartureSchema),
});
export const publicDestinationDetailSchema = publicDestinationSchema.extend({
  region: regionSchema,
  packages: z.array(publicPackageSummarySchema),
  guides: z.array(publicGuideSchema),
});
export const publicGuideDetailSchema = publicGuideSchema.extend({
  destinations: z.array(publicDestinationSchema),
  packages: z.array(publicPackageSummarySchema),
});

export const publicDestinationPageSchema = pageOf(publicDestinationSchema);
export const publicPackagePageSchema = pageOf(publicPackageSummarySchema);
export const publicGuidePageSchema = pageOf(publicGuideSchema);
export const adminDestinationPageSchema = pageOf(adminDestinationSchema);
export const adminRoutePageSchema = pageOf(adminRouteSchema);
export const adminGuidePageSchema = pageOf(adminGuideSchema);
export const adminPackagePageSchema = pageOf(adminPackageSchema);

export type Region = z.infer<typeof regionSchema>;
export type RouteDay = z.infer<typeof routeDaySchema>;
export type RouteInput = z.input<typeof routeInputSchema>;
export type RouteUpdate = z.input<typeof routeUpdateSchema>;
export type AdminRoute = z.infer<typeof adminRouteSchema>;
export type DestinationInput = z.input<typeof destinationInputSchema>;
export type DestinationUpdate = z.input<typeof destinationUpdateSchema>;
export type AdminDestination = z.infer<typeof adminDestinationSchema>;
export type GuideInput = z.input<typeof guideInputSchema>;
export type GuideUpdate = z.input<typeof guideUpdateSchema>;
export type AdminGuide = z.infer<typeof adminGuideSchema>;
export type PublicGuide = z.infer<typeof publicGuideSchema>;
export type PackageInput = z.input<typeof packageInputSchema>;
export type PackageUpdate = z.input<typeof packageUpdateSchema>;
export type AdminPackage = z.infer<typeof adminPackageSchema>;
export type DepartureInput = z.input<typeof departureInputSchema>;
export type DepartureUpdate = z.input<typeof departureUpdateSchema>;
export type AdminDeparture = z.infer<typeof adminDepartureSchema>;
export type PublicDeparture = z.infer<typeof publicDepartureSchema>;
export type PublicDestination = z.infer<typeof publicDestinationSchema>;
export type PublicDestinationDetail = z.infer<typeof publicDestinationDetailSchema>;
export type PublicPackage = z.infer<typeof publicPackageSchema>;
export type PublicPackageSummary = z.infer<typeof publicPackageSummarySchema>;
export type PublicPackageDetail = z.infer<typeof publicPackageDetailSchema>;
export type PublicGuideDetail = z.infer<typeof publicGuideDetailSchema>;
