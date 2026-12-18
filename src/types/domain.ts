/** Domain types shared by the API layer and the UI. See docs/plan.md §3. */

export type CurrencyCode = 'NPR' | 'USD';

/** Money in minor units (paisa, cents). Always an integer. Never converted between currencies. */
export interface Money {
  amount: number;
  currency: CurrencyCode;
}

export const difficulties = ['easy', 'moderate', 'challenging', 'strenuous'] as const;
export type Difficulty = (typeof difficulties)[number];

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export interface Region {
  id: string;
  slug: string;
  name: string;
  summary: string;
}

export interface RouteDay {
  day: number;
  title: string;
  description: string;
  from: string;
  to: string;
  /** Where you sleep (or the high point on a day trip). */
  altitudeM: number;
  walkingHours?: number;
  /** End point of the day, [lat, lng]. */
  coords: [lat: number, lng: number];
}

export interface Destination {
  id: string;
  slug: string;
  name: string;
  regionId: string;
  summary: string;
  overview: string;
  difficulty: Difficulty;
  typicalDays: { min: number; max: number };
  maxAltitudeM: number;
  bestSeasons: Season[];
  startPoint: string;
  endPoint: string;
  /** Reference route for the map and the route list. */
  route: RouteDay[];
  /** Cheapest package, filled in by the API. Null when there are no packages. */
  fromPrice: Money | null;
  /** Higher is more popular. Used for the default sort. */
  popularity: number;
}

export interface Agency {
  id: string;
  slug: string;
  name: string;
  about: string;
  basedIn: string;
  contactNote: string;
  isSample: true;
}

export interface Guide {
  id: string;
  slug: string;
  name: string;
  bio: string;
  /** ISO 639-1 codes, e.g. 'en', 'ne', 'de'. */
  languages: string[];
  destinationIds: string[];
  yearsExperience: number;
  agencyId: string | null;
  isSample: true;
}

export interface Package {
  id: string;
  slug: string;
  title: string;
  destinationId: string;
  agencyId: string;
  guideId: string | null;
  durationDays: number;
  /** In the package's own currency, never converted. */
  pricePerPerson: Money;
  groupSize: { min: number; max: number };
  included: string[];
  notIncluded: string[];
  itinerary: RouteDay[];
}

export type DepartureStatus = 'open' | 'sold_out' | 'cancelled';

export interface Departure {
  id: string;
  packageId: string;
  /** 'YYYY-MM-DD' in Nepal time. */
  startDate: string;
  seatsTotal: number;
  seatsLeft: number;
  status: DepartureStatus;
}

export type BookingStatus = 'pending_confirmation' | 'confirmed' | 'declined' | 'cancelled';

export interface BookingContact {
  name: string;
  email: string;
  phone: string;
  nationality: string;
  note?: string;
}

export interface Booking {
  /** e.g. 'CH-7K3M9Q' */
  bookingNumber: string;
  packageId: string;
  departureId: string;
  /** Snapshot at booking time, so a booking can be shown without more calls. */
  packageSlug: string;
  packageTitle: string;
  /** 'YYYY-MM-DD' in Nepal time. */
  departureDate: string;
  people: number;
  /** pricePerPerson × people, worked out by the API. */
  total: Money;
  contact: BookingContact;
  status: BookingStatus;
  /** ISO timestamp. */
  createdAt: string;
  /** True for mock-mode bookings, which are never sent to an agency. */
  isDemo: boolean;
}
