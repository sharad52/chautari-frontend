import type { Departure, Package } from '@/types/domain';
import { isPast } from './dates';

export type BookingBlockReason =
  | 'past_departure'
  | 'cancelled'
  | 'sold_out'
  | 'not_enough_seats'
  | 'below_group_minimum'
  | 'above_group_maximum'
  | 'invalid_people';

export type CanBookResult = { ok: true } | { ok: false; reason: BookingBlockReason };

/** The most people one booking may hold for this departure. 0 when it cannot be booked. */
export function maxPeople(departure: Departure, pkg: Pick<Package, 'groupSize'>): number {
  if (departure.status !== 'open') return 0;
  return Math.max(0, Math.min(departure.seatsLeft, pkg.groupSize.max));
}

/** Whether a departure can be chosen at all, ignoring the number of people. */
export function departureBlockReason(
  departure: Departure,
  today: string,
): Extract<BookingBlockReason, 'past_departure' | 'cancelled' | 'sold_out'> | null {
  if (isPast(departure.startDate, today)) return 'past_departure';
  if (departure.status === 'cancelled') return 'cancelled';
  if (departure.status === 'sold_out' || departure.seatsLeft <= 0) return 'sold_out';
  return null;
}

/**
 * The booking rules, used by the form and again by both API implementations.
 * `today` is a 'YYYY-MM-DD' date in Nepal time.
 */
export function canBook(
  departure: Departure,
  pkg: Pick<Package, 'groupSize'>,
  people: number,
  today: string,
): CanBookResult {
  const blocked = departureBlockReason(departure, today);
  if (blocked) return { ok: false, reason: blocked };
  if (!Number.isInteger(people) || people < 1) return { ok: false, reason: 'invalid_people' };
  if (people > departure.seatsLeft) return { ok: false, reason: 'not_enough_seats' };
  if (people > pkg.groupSize.max) return { ok: false, reason: 'above_group_maximum' };
  // A small party can join a departure that others have already filled to the minimum.
  const alreadyBooked = departure.seatsTotal - departure.seatsLeft;
  if (alreadyBooked + people < pkg.groupSize.min) {
    return { ok: false, reason: 'below_group_minimum' };
  }
  return { ok: true };
}
