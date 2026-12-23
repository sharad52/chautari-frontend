import 'server-only';
import type { PackageCardData } from '@/components/packages/PackageCard';
import type { PublicDeparture, PublicPackageDetail } from '@/lib/schemas';
import {
  countPackageFilters,
  matchesLengthAndCurrency,
  parsePackageFilters,
  type PackageFilters,
} from '@/lib/validation/package-filters';
import type { SearchParamsRecord } from '@/lib/validation/destination-filters';
import { getApi } from '@/server/api';
import type { Difficulty, RouteDay } from '@/types/domain';
import type { PhotoAsset } from '@/types/media';
import { isSampleContent, toPackageCard, toPhoto, toRouteDays } from './destinations';

const ALL = 100;

export type PackageListItem = {
  card: PackageCardData;
  route: { name: string; startPoint: string; endPoint: string } | null;
};

/** The /packages list: published packages, soonest departure first, filtered from the URL. */
export async function listPublicPackages(params: SearchParamsRecord): Promise<{
  items: PackageListItem[];
  destinations: Array<{ slug: string; name: string }>;
  filters: PackageFilters;
  active: number;
}> {
  const api = getApi().public;
  const [packages, destinations] = await Promise.all([
    api.listPackages({ pageSize: ALL, sort: 'departure' }),
    api.listDestinations({ pageSize: ALL, sort: 'name' }),
  ]);
  const filters = parsePackageFilters(
    params,
    destinations.items.map((d) => d.slug),
  );
  const byId = new Map(destinations.items.map((d) => [d.id, d]));
  const items = packages.items
    .filter(
      (p) =>
        matchesLengthAndCurrency(p, filters) &&
        (!filters.destination || byId.get(p.destinationId)?.slug === filters.destination),
    )
    .map((p) => {
      const d = byId.get(p.destinationId);
      return {
        card: toPackageCard(p),
        route: d ? { name: d.name, startPoint: d.startPoint, endPoint: d.endPoint } : null,
      };
    });
  return {
    items,
    destinations: destinations.items.map((d) => ({ slug: d.slug, name: d.name })),
    filters,
    active: countPackageFilters(filters),
  };
}

/** Everything the package page shows, and nothing more. Prices come from the server as stored. */
export type PackagePageDto = {
  slug: string;
  title: string;
  durationDays: number;
  pricePerPerson: PublicPackageDetail['pricePerPerson'];
  groupSize: { min: number; max: number };
  included: string[];
  notIncluded: string[];
  /** Rich text: render with <RichText>. */
  cancellationPolicy: string;
  itinerary: RouteDay[];
  departures: PublicDeparture[];
  guides: Array<{ slug: string; name: string }>;
  destination: {
    slug: string;
    name: string;
    startPoint: string;
    endPoint: string;
    maxAltitudeM: number;
    difficulty: Difficulty;
  };
  photo: PhotoAsset | null;
  isSample: boolean;
  seo: { title?: string | undefined; description?: string | undefined };
};

export function toPackagePage(p: PublicPackageDetail, isSample: boolean): PackagePageDto {
  const d = p.destination;
  return {
    slug: p.slug,
    title: p.title,
    durationDays: p.durationDays,
    pricePerPerson: p.pricePerPerson,
    groupSize: p.groupSize,
    included: p.included,
    notIncluded: p.notIncluded,
    cancellationPolicy: p.cancellationPolicy,
    itinerary: toRouteDays(p.itinerary),
    departures: [...p.departures].sort((a, b) => a.startDate.localeCompare(b.startDate)),
    guides: p.guides.map((g) => ({ slug: g.slug, name: g.name })),
    destination: {
      slug: d.slug,
      name: d.name,
      startPoint: d.startPoint,
      endPoint: d.endPoint,
      maxAltitudeM: d.maxAltitudeM,
      difficulty: d.difficulty,
    },
    photo: toPhoto(p.coverImage ?? d.coverImage),
    isSample,
    seo: { title: p.seo?.title, description: p.seo?.description },
  };
}

/** A published package by its address, or null. */
export async function getPublicPackage(slug: string): Promise<PackagePageDto | null> {
  const p = await getApi().public.getPackage(slug);
  return p ? toPackagePage(p, isSampleContent()) : null;
}

/** For generateStaticParams: an outage at build time means pages render on demand instead. */
export async function publishedPackageSlugs(): Promise<string[]> {
  try {
    return (await getApi().public.listPackages({ pageSize: ALL })).items.map((p) => p.slug);
  } catch {
    return [];
  }
}
