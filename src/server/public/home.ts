import 'server-only';
import type { DestinationTrip } from '@/components/destinations/DestinationCard';
import type { RegionTile } from '@/components/destinations/RegionList';
import type { GuideCardData } from '@/components/guides/GuideCard';
import type { PackageCardData } from '@/components/packages/PackageCard';
import { isInternalPath, type PublicDestination, type PublicHomepageSection } from '@/lib/schemas';
import { getApi } from '@/server/api';
import type { PhotoAsset } from '@/types/media';
import { isSampleContent, toGuideCard, toPackageCard, toPhoto } from './destinations';
import type { FaqDto } from './faqs';

const ALL = 100;

type Titled = { title: string; lead: string };
export type HomeDestination = {
  destination: PublicDestination;
  regionName: string;
  photo: PhotoAsset | null;
  trip?: DestinationTrip;
};
export type HomeTestimonial = {
  id: string;
  authorName: string;
  authorCountry: string;
  quote: string;
  rating: number | null;
  tripMonth: string;
};

/** One home page section, ready to render: only what the page shows. */
export type HomeSection =
  | {
      type: 'hero';
      eyebrow: string;
      title: string;
      lead: string;
      searchPlaceholder: string;
      popularSearches: Array<{ label: string; href: string }>;
      photo: PhotoAsset | null;
    }
  | ({ type: 'nextDepartures'; packages: PackageCardData[] } & Titled)
  | { type: 'valueProps'; title: string; items: Array<{ title: string; body: string }> }
  | ({ type: 'popularDestinations'; destinations: HomeDestination[] } & Titled)
  | ({ type: 'regions'; tiles: RegionTile[] } & Titled)
  | { type: 'howItWorks'; title: string; steps: Array<{ title: string; body: string }> }
  | {
      type: 'guidesCta';
      title: string;
      body: string;
      points: string[];
      ctaLabel: string;
      guides: GuideCardData[];
    }
  | { type: 'testimonials'; title: string; items: HomeTestimonial[] }
  | { type: 'faq'; title: string; items: FaqDto[] };

export type HomePageDto = {
  sections: HomeSection[];
  counts: { destinations: number; guides: number; packages: number };
  isSample: boolean;
};

/** Picked ids in the owner's order, keeping only those still published; none picked: `fallback`. */
function pick<T extends { id: string }>(items: T[], ids: string[], fallback: T[]): T[] {
  if (ids.length === 0) return fallback;
  const byId = new Map(items.map((i) => [i.id, i]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/**
 * The home page: the visible sections in the owner's order, each filled from
 * published content. A section with nothing to show is left out (D6), and so
 * are picked items that are no longer published.
 */
export async function getHomePage(): Promise<HomePageDto> {
  const api = getApi().public;
  const [raw, destinations, regions, packages, guides] = await Promise.all([
    api.homepage(),
    api.listDestinations({ pageSize: ALL, sort: 'popular' }),
    api.regions(),
    api.listPackages({ pageSize: ALL, sort: 'departure' }),
    api.listGuides({ pageSize: ALL }),
  ]);
  const types = new Set(raw.map((s) => s.type));
  const [testimonials, faqs] = await Promise.all([
    types.has('testimonials') ? api.listTestimonials({ pageSize: ALL }) : null,
    types.has('faq') ? api.listFaqs({ scope: 'general' }) : null,
  ]);
  const isSample = isSampleContent();
  const regionName = new Map(regions.map((r) => [r.id, r.name]));
  const toHomeDestination = (d: PublicDestination): HomeDestination => ({
    destination: d,
    regionName: regionName.get(d.regionId) ?? '',
    photo: toPhoto(d.coverImage),
  });

  const build = (s: PublicHomepageSection): HomeSection | null => {
    switch (s.type) {
      case 'hero':
        return {
          type: 'hero',
          eyebrow: s.data.eyebrow,
          title: s.data.title,
          lead: s.data.lead,
          searchPlaceholder: s.data.searchPlaceholder,
          // Checked again: only paths on this site become links.
          popularSearches: s.data.popularSearches.filter((p) => isInternalPath(p.href)),
          photo: toPhoto(s.data.image),
        };
      case 'nextDepartures': {
        const open = packages.items.filter((p) => p.nextDeparture !== null).slice(0, s.data.limit);
        return open.length === 0
          ? null
          : {
              type: s.type,
              title: s.data.title,
              lead: s.data.lead,
              packages: open.map(toPackageCard),
            };
      }
      case 'valueProps':
        return { type: s.type, title: s.data.title, items: s.data.items };
      case 'popularDestinations': {
        const shown = pick(
          destinations.items,
          s.data.destinationIds,
          destinations.items.slice(0, 6),
        );
        return shown.length === 0
          ? null
          : {
              type: s.type,
              title: s.data.title,
              lead: s.data.lead,
              destinations: shown.map(toHomeDestination),
            };
      }
      case 'regions': {
        const tiles = regions.map((r) => {
          const inRegion = destinations.items.filter((d) => d.regionId === r.id);
          return { ...r, trekCount: inRegion.length, photo: toPhoto(inRegion[0]?.coverImage) };
        });
        return tiles.length === 0
          ? null
          : { type: s.type, title: s.data.title, lead: s.data.lead, tiles };
      }
      case 'howItWorks':
        return { type: s.type, title: s.data.title, steps: s.data.steps };
      case 'guidesCta':
        return {
          type: s.type,
          title: s.data.title,
          body: s.data.body,
          points: s.data.points,
          ctaLabel: s.data.ctaLabel,
          guides: guides.items.slice(0, 3).map((g) => toGuideCard(g, isSample)),
        };
      case 'testimonials': {
        const all = testimonials?.items ?? [];
        const items = pick(all, s.data.testimonialIds, all.slice(0, 3)).map((x) => ({
          id: x.id,
          authorName: x.authorName,
          authorCountry: x.authorCountry,
          quote: x.quote,
          rating: x.rating,
          tripMonth: x.tripMonth,
        }));
        return items.length === 0 ? null : { type: s.type, title: s.data.title, items };
      }
      case 'faq': {
        const all = (faqs ?? []).map((f) => ({
          id: f.id,
          question: f.question,
          answer: f.answer,
          category: f.category,
        }));
        const items = pick(all, s.data.faqIds, all);
        return items.length === 0 ? null : { type: s.type, title: s.data.title, items };
      }
    }
  };

  return {
    sections: [...raw].sort((a, b) => a.position - b.position).flatMap((s) => build(s) ?? []),
    counts: {
      destinations: destinations.items.length,
      guides: guides.items.length,
      packages: packages.items.length,
    },
    isSample,
  };
}
