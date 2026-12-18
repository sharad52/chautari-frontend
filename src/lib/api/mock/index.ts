import { canBook } from '@/lib/booking-rules';
import { todayInNepal } from '@/lib/dates';
import { multiplyMoney } from '@/lib/money';
import { createBookingSchema, fieldErrors, lookupBookingSchema } from '@/lib/validation/booking';
import type { Booking } from '@/types/domain';
import { ApiError } from '../errors';
import type { ChautariApi } from '../types';
import { browserStorage, createBookingStore, newBookingNumber } from './bookings';
import { createCatalog } from './catalog';

export interface MockApiOptions {
  /** 'YYYY-MM-DD' in Nepal time. Defaults to the real today. */
  today?: () => string;
  storage?: () => Storage | null;
  now?: () => Date;
}

/** Sample catalog in memory, demo bookings in localStorage. Never sends anything anywhere. */
export function createMockApi({
  today = () => todayInNepal(),
  storage = browserStorage,
  now = () => new Date(),
}: MockApiOptions = {}): ChautariApi {
  const store = createBookingStore(storage);
  const catalog = () =>
    createCatalog({
      today: today(),
      seatsTaken: () => {
        const taken: Record<string, number> = {};
        for (const b of store.all()) taken[b.departureId] = (taken[b.departureId] ?? 0) + b.people;
        return taken;
      },
    });

  return {
    async listRegions() {
      return catalog().listRegions();
    },
    async listDestinations(q) {
      return catalog().listDestinations(q);
    },
    async getDestination(slug) {
      return catalog().getDestination(slug);
    },
    async listDestinationSlugs() {
      return catalog().listDestinationSlugs();
    },
    async getPackage(slug) {
      return catalog().getPackage(slug);
    },
    async listPackages() {
      return catalog().listPackages();
    },
    async listPackageSlugs() {
      return catalog().listPackageSlugs();
    },
    async listGuides(q) {
      return catalog().listGuides(q);
    },
    async getGuide(slug) {
      return catalog().getGuide(slug);
    },
    async listGuideSlugs() {
      return catalog().listGuideSlugs();
    },

    async createBooking(input) {
      const parsed = createBookingSchema.safeParse(input);
      if (!parsed.success) {
        throw new ApiError('validation', 'Invalid booking', fieldErrors(parsed.error));
      }
      const data = parsed.data;
      const c = catalog();
      const pkg = c.findPackage(data.packageSlug);
      if (!pkg) throw new ApiError('not_found', 'Package not found');
      const departure = c.departures().find((d) => d.id === data.departureId);
      if (!departure || departure.packageId !== pkg.id) {
        throw new ApiError('not_found', 'Departure not found');
      }

      // The same rules as the form, checked again here.
      const rule = canBook(departure, pkg, data.people, today());
      if (!rule.ok) {
        switch (rule.reason) {
          case 'past_departure':
            throw new ApiError('past_departure');
          case 'sold_out':
          case 'cancelled':
            throw new ApiError('sold_out');
          case 'not_enough_seats':
            throw new ApiError('not_enough_seats');
          default:
            throw new ApiError('validation', rule.reason, { people: rule.reason });
        }
      }

      const booking: Booking = {
        bookingNumber: newBookingNumber(),
        packageId: pkg.id,
        departureId: departure.id,
        packageSlug: pkg.slug,
        packageTitle: pkg.title,
        departureDate: departure.startDate,
        people: data.people,
        total: multiplyMoney(pkg.pricePerPerson, data.people),
        contact: data.contact,
        status: 'pending_confirmation',
        createdAt: now().toISOString(),
        isDemo: true,
      };
      store.add(booking);
      return structuredClone(booking);
    },

    async lookupBooking(input) {
      const parsed = lookupBookingSchema.safeParse(input);
      if (!parsed.success) {
        throw new ApiError('validation', 'Invalid lookup', fieldErrors(parsed.error));
      }
      const { bookingNumber, email } = parsed.data;
      const found = store
        .all()
        .find(
          (b) =>
            b.bookingNumber === bookingNumber &&
            b.contact.email.toLowerCase() === email.toLowerCase(),
        );
      return found ? structuredClone(found) : null;
    },
  };
}
