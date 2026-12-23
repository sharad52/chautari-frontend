import type { PackageCardData } from '@/components/packages/PackageCard';
import { departureBlockReason } from '@/lib/booking-rules';
import type { Departure, Season } from '@/types/domain';

/** The trekking year, in the order the site lists it. */
export const seasonOrder: Season[] = ['spring', 'summer', 'autumn', 'winter'];

/** The season a 'YYYY-MM-DD' date falls in: March to May is spring, and so on. */
export function seasonOf(date: string): Season {
  const month = Number(date.slice(5, 7));
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

/** A package as the season card shows it, with every date it runs. */
export type SeasonPackage = PackageCardData & { departures: Departure[] };

export type SeasonTrip = {
  pkg: SeasonPackage;
  departure: Departure;
  season: Season;
  /** False when no open date falls in a good season, and this is just the soonest one. */
  inSeason: boolean;
};

/**
 * The soonest date that can be booked in one of the good seasons. If there is
 * none, the soonest date of all, marked as out of season. Null with no open dates.
 */
export function nextTripInSeason(
  packages: SeasonPackage[],
  goodSeasons: Season[],
  today: string,
): SeasonTrip | null {
  const trips = packages
    .flatMap((pkg) =>
      pkg.departures
        .filter((d) => departureBlockReason(d, today) === null)
        .map((departure) => {
          const season = seasonOf(departure.startDate);
          return { pkg, departure, season, inSeason: goodSeasons.includes(season) };
        }),
    )
    .sort((a, b) => {
      if (a.departure.startDate !== b.departure.startDate) {
        return a.departure.startDate < b.departure.startDate ? -1 : 1;
      }
      return a.pkg.title.localeCompare(b.pkg.title, 'en');
    });
  return trips.find((trip) => trip.inSeason) ?? trips[0] ?? null;
}
