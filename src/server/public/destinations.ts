import 'server-only';
import type { DestinationTrip } from '@/components/destinations/DestinationCard';
import type { GuideCardData } from '@/components/guides/GuideCard';
import type { PackageCardData } from '@/components/packages/PackageCard';
import type {
  PublicDestination,
  PublicDestinationDetail,
  PublicGuide,
  PublicImage,
  PublicPackageSummary,
  Region,
  RouteDay as ApiRouteDay,
} from '@/lib/schemas';
import type { DestinationFilters } from '@/lib/validation/destination-filters';
import { toDestinationQuery } from '@/lib/validation/destination-filters';
import { richTextToPlain } from '@/lib/rich-text';
import { getApi } from '@/server/api';
import { serverEnv } from '@/server/env';
import type { Money, RouteDay } from '@/types/domain';
import type { PhotoAsset } from '@/types/media';

/** Lists read in one call. More than this many published items would need paging here. */
const ALL = 100;

/** Mock content is sample data and says so; a real backend's content is not. */
export const isSampleContent = () => serverEnv().apiMode === 'mock';

export function toPhoto(img: PublicImage | null | undefined): PhotoAsset | null {
  if (!img) return null;
  const c = img.credit;
  return {
    src: {
      src: img.url,
      width: img.width,
      height: img.height,
      ...(img.blurDataUrl ? { blurDataURL: img.blurDataUrl } : {}),
    },
    alt: img.alt,
    credit:
      c && c.licenseUrl && c.sourceUrl
        ? { author: c.author, license: c.license, licenseUrl: c.licenseUrl, sourceUrl: c.sourceUrl }
        : null,
  };
}

export const toRouteDays = (days: ApiRouteDay[]): RouteDay[] =>
  days.map((d) => ({
    day: d.day,
    title: d.title,
    description: d.description,
    from: d.from,
    to: d.to,
    altitudeM: d.altitudeM,
    coords: d.coords,
    ...(d.walkingHours === null ? {} : { walkingHours: d.walkingHours }),
  }));

export const toGuideCard = (g: PublicGuide, isSample: boolean): GuideCardData => ({
  slug: g.slug,
  name: g.name,
  bio: richTextToPlain(g.bio),
  photoUrl: g.photo?.url ?? null,
  yearsExperience: g.yearsExperience,
  languages: g.languages,
  isSample,
});

export function toPackageCard(p: PublicPackageSummary): PackageCardData {
  const guide = p.guides[0];
  return {
    slug: p.slug,
    title: p.title,
    durationDays: p.durationDays,
    groupSize: p.groupSize,
    pricePerPerson: p.pricePerPerson,
    nextDeparture: p.nextDeparture,
    agency: null,
    guide: guide ? { name: guide.name, yearsExperience: guide.yearsExperience } : null,
  };
}

/** Everything the destination page and the admin preview show, and nothing more. */
export type DestinationPageDto = {
  slug: string;
  name: string;
  summary: string;
  /** Rich text: render with <RichText>. */
  description: string;
  difficulty: PublicDestination['difficulty'];
  typicalDays: { min: number; max: number };
  maxAltitudeM: number;
  bestSeasons: PublicDestination['bestSeasons'];
  permits: string[];
  startPoint: string;
  endPoint: string;
  region: { slug: string; name: string } | null;
  route: RouteDay[];
  photo: PhotoAsset | null;
  fromPrice: Money | null;
  packages: PackageCardData[];
  guides: GuideCardData[];
  seo: { title?: string | undefined; description?: string | undefined };
};

export function toDestinationPage(
  d: PublicDestinationDetail,
  isSample: boolean,
): DestinationPageDto {
  return {
    slug: d.slug,
    name: d.name,
    summary: d.summary,
    description: d.description,
    difficulty: d.difficulty,
    typicalDays: d.typicalDays,
    maxAltitudeM: d.maxAltitudeM,
    bestSeasons: d.bestSeasons,
    permits: d.permits,
    startPoint: d.startPoint,
    endPoint: d.endPoint,
    region: { slug: d.region.slug, name: d.region.name },
    route: toRouteDays(d.route),
    photo: toPhoto(d.coverImage),
    fromPrice: d.fromPrice,
    packages: d.packages.map(toPackageCard),
    guides: d.guides.map((g) => toGuideCard(g, isSample)),
    seo: { title: d.seo?.title, description: d.seo?.description },
  };
}

/** A published destination by its address, or null (a draft or archived one is null too). */
export async function getPublicDestination(slug: string): Promise<DestinationPageDto | null> {
  const d = await getApi().public.getDestination(slug);
  return d ? toDestinationPage(d, isSampleContent()) : null;
}

/** For generateStaticParams: an outage at build time means pages render on demand instead. */
export async function publishedDestinationSlugs(): Promise<string[]> {
  try {
    return (await getApi().public.listDestinations({ pageSize: ALL })).items.map((d) => d.slug);
  } catch {
    return [];
  }
}

export type DestinationListItem = {
  destination: PublicDestination;
  regionName: string;
  photo: PhotoAsset | null;
  trip: DestinationTrip;
};

export async function listPublicDestinations(filters: DestinationFilters): Promise<{
  items: DestinationListItem[];
  regions: Region[];
  isSample: boolean;
}> {
  const api = getApi().public;
  const q = toDestinationQuery(filters);
  const [page, regions, packages, guides] = await Promise.all([
    api.listDestinations({
      pageSize: ALL,
      ...(q.q ? { q: q.q } : {}),
      ...(q.region ? { region: q.region } : {}),
      ...(q.difficulty ? { difficulty: q.difficulty } : {}),
      ...(q.minDays !== undefined ? { minDays: q.minDays } : {}),
      ...(q.maxDays !== undefined ? { maxDays: q.maxDays } : {}),
      ...(q.budgetMax ? { budgetMax: q.budgetMax.amount, currency: q.budgetMax.currency } : {}),
      ...(q.sort ? { sort: q.sort } : {}),
    }),
    api.regions(),
    api.listPackages({ pageSize: ALL }),
    api.listGuides({ pageSize: ALL }),
  ]);
  const regionName = new Map(regions.map((r) => [r.id, r.name]));
  // The same guides as on the destination's own page: those who work there, and those on its packages.
  const tripFor = (id: string): DestinationTrip => {
    const here = packages.items.filter((p) => p.destinationId === id);
    const names = guides.items
      .filter((g) => g.destinationIds.includes(id) || here.some((p) => p.guideIds.includes(g.id)))
      .map((g) => g.name);
    return { guideNames: names, hasPackages: here.length > 0 };
  };
  return {
    items: page.items.map((d) => ({
      destination: d,
      regionName: regionName.get(d.regionId) ?? '',
      photo: toPhoto(d.coverImage),
      trip: tripFor(d.id),
    })),
    regions,
    isSample: isSampleContent(),
  };
}
