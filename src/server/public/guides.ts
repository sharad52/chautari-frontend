import 'server-only';
import type { DestinationCardProps } from '@/components/destinations/DestinationCard';
import type { GuideCardData, GuideTrips } from '@/components/guides/GuideCard';
import type { PackageCardData } from '@/components/packages/PackageCard';
import { languageName } from '@/lib/format';
import type { PublicGuide, PublicGuideDetail, PublicPackageSummary } from '@/lib/schemas';
import type { GuideFilters } from '@/lib/validation/guide-filters';
import { getApi } from '@/server/api';
import type { PhotoAsset } from '@/types/media';
import { isSampleContent, toGuideCard, toPackageCard, toPhoto } from './destinations';

const ALL = 100;

const bySoonest = (a: PublicPackageSummary, b: PublicPackageSummary) =>
  (a.nextDeparture?.startDate ?? '9999').localeCompare(b.nextDeparture?.startDate ?? '9999');

export type GuideListItem = { guide: GuideCardData; trips: GuideTrips };

/**
 * The /guides list: published guides only, each with the places they walk
 * and the soonest trip they lead (to the chosen destination, if one is chosen).
 */
export async function listPublicGuides(filters: GuideFilters): Promise<{
  items: GuideListItem[];
  destinations: Array<{ slug: string; name: string }>;
  languages: string[];
}> {
  const api = getApi().public;
  const [page, every, destinations, packages] = await Promise.all([
    api.listGuides({
      pageSize: ALL,
      ...(filters.destination ? { destination: filters.destination } : {}),
      ...(filters.language ? { language: filters.language } : {}),
    }),
    api.listGuides({ pageSize: ALL }),
    api.listDestinations({ pageSize: ALL, sort: 'name' }),
    api.listPackages({ pageSize: ALL }),
  ]);
  const isSample = isSampleContent();
  const chosen = destinations.items.find((d) => d.slug === filters.destination);
  const soonest = [...packages.items].sort(bySoonest);
  const tripsFor = (g: PublicGuide): GuideTrips => {
    const led = soonest.filter((p) => p.guideIds.includes(g.id));
    const toChosen = led.filter((p) => p.destinationId === chosen?.id);
    // Count and "next" come from the same trips, so the card never calls a later trip the next one.
    const trips = toChosen.some((p) => p.nextDeparture !== null) ? toChosen : led;
    const next = trips.find((p) => p.nextDeparture !== null);
    return {
      routes: destinations.items.filter((d) => g.destinationIds.includes(d.id)).map((d) => d.name),
      next: next
        ? {
            slug: next.slug,
            title: next.title,
            pricePerPerson: next.pricePerPerson,
            nextDeparture: next.nextDeparture,
          }
        : null,
      count: trips.length,
    };
  };
  // Offer only languages that some published guide speaks, by English name.
  const languages = [...new Set(every.items.flatMap((g) => g.languages))].sort((a, b) =>
    languageName(a).localeCompare(languageName(b), 'en'),
  );
  return {
    items: page.items.map((g) => ({ guide: toGuideCard(g, isSample), trips: tripsFor(g) })),
    destinations: destinations.items.map((d) => ({ slug: d.slug, name: d.name })),
    languages,
  };
}

/** Everything the guide page shows, and nothing more: no licence number, no contact details. */
export type GuidePageDto = {
  slug: string;
  name: string;
  /** Rich text: render with <RichText>. */
  bio: string;
  yearsExperience: number;
  languages: string[];
  availability: PublicGuide['availability'];
  availabilityNote: string;
  photo: PhotoAsset | null;
  packages: PackageCardData[];
  destinations: Array<{
    destination: DestinationCardProps['destination'];
    regionName: string;
    photo: PhotoAsset | null;
  }>;
  isSample: boolean;
};

export function toGuidePage(
  g: PublicGuideDetail,
  regions: Array<{ id: string; name: string }>,
  isSample: boolean,
): GuidePageDto {
  const regionName = new Map(regions.map((r) => [r.id, r.name]));
  return {
    slug: g.slug,
    name: g.name,
    bio: g.bio,
    yearsExperience: g.yearsExperience,
    languages: g.languages,
    availability: g.availability,
    availabilityNote: g.availabilityNote,
    photo: toPhoto(g.photo),
    packages: [...g.packages].sort(bySoonest).map(toPackageCard),
    destinations: g.destinations.map((d) => ({
      destination: d,
      regionName: regionName.get(d.regionId) ?? '',
      photo: toPhoto(d.coverImage),
    })),
    isSample,
  };
}

/** A published guide by its address, or null. */
export async function getPublicGuide(slug: string): Promise<GuidePageDto | null> {
  const api = getApi().public;
  const [g, regions] = await Promise.all([api.getGuide(slug), api.regions()]);
  return g ? toGuidePage(g, regions, isSampleContent()) : null;
}

/** For generateStaticParams: an outage at build time means pages render on demand instead. */
export async function publishedGuideSlugs(): Promise<string[]> {
  try {
    return (await getApi().public.listGuides({ pageSize: ALL })).items.map((g) => g.slug);
  } catch {
    return [];
  }
}
