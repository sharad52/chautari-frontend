import type {
  Agency,
  Booking,
  BookingContact,
  Departure,
  Destination,
  Difficulty,
  Guide,
  Money,
  Package,
  Region,
} from '@/types/domain';

export const destinationSorts = [
  'popular',
  'price-asc',
  'price-desc',
  'days-asc',
  'days-desc',
  'name',
] as const;
export type DestinationSort = (typeof destinationSorts)[number];

export interface DestinationQuery {
  /** Region slug. */
  region?: string;
  difficulty?: Difficulty;
  /** Keeps destinations whose typical length overlaps this range. */
  minDays?: number;
  maxDays?: number;
  /** Matches packages in this same currency only. */
  budgetMax?: Money;
  /** Free text: name, region, summary, start and end points. */
  q?: string;
  sort?: DestinationSort;
}

export interface GuideQuery {
  /** Destination slug. */
  destination?: string;
  /** ISO 639-1 code. */
  language?: string;
}

export interface CreateBookingInput {
  packageSlug: string;
  departureId: string;
  people: number;
  contact: BookingContact;
}

export interface LookupBookingInput {
  bookingNumber: string;
  email: string;
}

/** A package as listed on a destination page. */
export interface PackageSummary extends Package {
  agency: Agency;
  guide: Guide | null;
  /** The next departure that can still be booked, or null. */
  nextDeparture: Departure | null;
}

export interface DestinationDetail extends Destination {
  region: Region;
  packages: PackageSummary[];
  guides: Guide[];
}

export interface PackageDetail extends Package {
  agency: Agency;
  guide: Guide | null;
  destination: Destination;
  region: Region;
  /** Every departure, past ones included, sorted by date. */
  departures: Departure[];
}

export interface GuideDetail extends Guide {
  agency: Agency | null;
  destinations: Destination[];
  /** Packages this guide leads, each with its next bookable departure. */
  packages: PackageSummary[];
}

export interface ChautariApi {
  listRegions(): Promise<Region[]>;
  listDestinations(query?: DestinationQuery): Promise<Destination[]>;
  getDestination(slug: string): Promise<DestinationDetail | null>;
  listDestinationSlugs(): Promise<string[]>;
  getPackage(slug: string): Promise<PackageDetail | null>;
  /** Every package, soonest bookable departure first; those without one go last. */
  listPackages(): Promise<PackageSummary[]>;
  listPackageSlugs(): Promise<string[]>;
  listGuides(query?: GuideQuery): Promise<Guide[]>;
  getGuide(slug: string): Promise<GuideDetail | null>;
  listGuideSlugs(): Promise<string[]>;
  createBooking(input: CreateBookingInput): Promise<Booking>;
  lookupBooking(input: LookupBookingInput): Promise<Booking | null>;
}
