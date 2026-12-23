import 'server-only';
import type { PackageCardData } from '@/components/packages/PackageCard';
import type { Season } from '@/lib/schemas';
import { nextTripInSeason, type SeasonTrip } from '@/lib/seasons';
import { getApi } from '@/server/api';
import { toPackageCard } from './destinations';

const ALL = 100;

export type ContactOverview = {
  destinationNames: string[];
  counts: { destinations: number; guides: number; bookable: number };
  nextTrip: {
    card: PackageCardData;
    place: { name: string; startPoint: string; endPoint: string } | null;
  } | null;
};

/** What the contact page links to: counts, trek names for the message form, and the next trip. */
export async function getContactOverview(): Promise<ContactOverview> {
  const api = getApi().public;
  const [destinations, guides, packages] = await Promise.all([
    api.listDestinations({ pageSize: ALL, sort: 'name' }),
    api.listGuides({ pageSize: ALL }),
    api.listPackages({ pageSize: ALL, sort: 'departure' }),
  ]);
  const bookable = packages.items.filter((p) => p.nextDeparture !== null);
  const next = bookable[0];
  const d = next ? destinations.items.find((x) => x.id === next.destinationId) : undefined;
  return {
    destinationNames: destinations.items.map((x) => x.name),
    counts: {
      destinations: destinations.items.length,
      guides: guides.items.length,
      bookable: bookable.length,
    },
    nextTrip: next
      ? {
          card: toPackageCard(next),
          place: d ? { name: d.name, startPoint: d.startPoint, endPoint: d.endPoint } : null,
        }
      : null,
  };
}

export type SeasonTrekDestination = {
  slug: string;
  name: string;
  startPoint: string;
  endPoint: string;
  bestSeasons: Season[];
};

/** Each trek with its good seasons and the next trip in one of them. Every date is read, not only the soonest. */
export async function getWhenToGo(
  today: string,
): Promise<Array<{ destination: SeasonTrekDestination; trip: SeasonTrip | null }>> {
  const api = getApi().public;
  const [destinations, summaries] = await Promise.all([
    api.listDestinations({ pageSize: ALL, sort: 'popular' }),
    api.listPackages({ pageSize: ALL }),
  ]);
  // A summary carries only the soonest date, which may be out of season: read every date.
  const details = await Promise.all(summaries.items.map((p) => api.getPackage(p.slug)));
  const packages = summaries.items.flatMap((p, i) => {
    const detail = details[i];
    return detail
      ? [{ ...toPackageCard(p), destinationId: p.destinationId, departures: detail.departures }]
      : [];
  });
  return destinations.items.map((d) => ({
    destination: {
      slug: d.slug,
      name: d.name,
      startPoint: d.startPoint,
      endPoint: d.endPoint,
      bestSeasons: d.bestSeasons,
    },
    trip: nextTripInSeason(
      packages.filter((p) => p.destinationId === d.id),
      d.bestSeasons,
      today,
    ),
  }));
}
