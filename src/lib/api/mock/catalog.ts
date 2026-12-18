import { departureBlockReason } from '@/lib/booking-rules';
import { currencyOrder, pickFromPrice } from '@/lib/money';
import {
  agencies,
  destinations as destinationSeeds,
  guides,
  makeDepartures,
  packages,
  regions,
} from '@/lib/mock-data';
import type { Departure, Destination, Guide, Package, Region } from '@/types/domain';
import type {
  DestinationDetail,
  DestinationQuery,
  GuideDetail,
  GuideQuery,
  PackageDetail,
  PackageSummary,
} from '../types';

/** structuredClone so callers can never change the sample data. */
const copy = <T>(v: T): T => structuredClone(v);

const normalise = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export interface CatalogOptions {
  /** 'YYYY-MM-DD' in Nepal time. */
  today: string;
  /** Seats taken by demo bookings in this browser, per departure id. */
  seatsTaken?: () => Record<string, number>;
}

/** The in-memory catalog behind the mock API. */
export function createCatalog({ today, seatsTaken = () => ({}) }: CatalogOptions) {
  const baseDepartures = makeDepartures(today);

  const regionById = new Map(regions.map((r) => [r.id, r]));
  const regionBySlug = new Map(regions.map((r) => [r.slug, r]));
  const agencyById = new Map(agencies.map((a) => [a.id, a]));
  const guideById = new Map(guides.map((g) => [g.id, g]));

  function departures(): Departure[] {
    const taken = seatsTaken();
    return baseDepartures.map((d) => {
      const left = Math.max(0, d.seatsLeft - (taken[d.id] ?? 0));
      const status = d.status === 'open' && left === 0 ? 'sold_out' : d.status;
      return { ...d, seatsLeft: left, status };
    });
  }

  function departuresOf(packageId: string): Departure[] {
    return departures()
      .filter((d) => d.packageId === packageId)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }

  function packagesOf(destinationId: string): Package[] {
    return packages.filter((p) => p.destinationId === destinationId);
  }

  function toDestination(seed: (typeof destinationSeeds)[number]): Destination {
    return {
      ...seed,
      fromPrice: pickFromPrice(packagesOf(seed.id).map((p) => p.pricePerPerson)),
    };
  }

  function region(id: string): Region {
    const r = regionById.get(id);
    if (!r) throw new Error(`Sample data: unknown region ${id}`);
    return r;
  }

  function summary(p: Package): PackageSummary {
    const agency = agencyById.get(p.agencyId);
    if (!agency) throw new Error(`Sample data: unknown agency ${p.agencyId}`);
    const next = departuresOf(p.id).find((d) => departureBlockReason(d, today) === null) ?? null;
    return {
      ...p,
      agency,
      guide: p.guideId ? (guideById.get(p.guideId) ?? null) : null,
      nextDeparture: next,
    };
  }

  function matchesQuery(dst: Destination, q: DestinationQuery): boolean {
    if (q.region) {
      const r = regionBySlug.get(q.region);
      if (!r || dst.regionId !== r.id) return false;
    }
    if (q.difficulty && dst.difficulty !== q.difficulty) return false;
    if (q.minDays !== undefined && dst.typicalDays.max < q.minDays) return false;
    if (q.maxDays !== undefined && dst.typicalDays.min > q.maxDays) return false;
    if (q.budgetMax) {
      const budget = q.budgetMax;
      const fits = packagesOf(dst.id).some(
        (p) =>
          p.pricePerPerson.currency === budget.currency && p.pricePerPerson.amount <= budget.amount,
      );
      if (!fits) return false;
    }
    if (q.q) {
      const hay = normalise(
        [
          dst.name,
          region(dst.regionId).name,
          dst.summary,
          dst.startPoint,
          dst.endPoint,
          ...dst.route.map((r) => r.to),
        ].join(' '),
      );
      const words = normalise(q.q).split(/\s+/).filter(Boolean);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  }

  /** Price sorts group by currency (NPR, then USD); destinations without packages go last. */
  function comparePrice(a: Destination, b: Destination): number {
    if (!a.fromPrice || !b.fromPrice) return (a.fromPrice ? 0 : 1) - (b.fromPrice ? 0 : 1);
    const byCurrency =
      currencyOrder.indexOf(a.fromPrice.currency) - currencyOrder.indexOf(b.fromPrice.currency);
    return byCurrency || a.fromPrice.amount - b.fromPrice.amount;
  }

  const sorters: Record<
    NonNullable<DestinationQuery['sort']>,
    (a: Destination, b: Destination) => number
  > = {
    popular: (a, b) => b.popularity - a.popularity,
    'price-asc': comparePrice,
    'price-desc': (a, b) => {
      if (!a.fromPrice || !b.fromPrice) return comparePrice(a, b);
      const byCurrency =
        currencyOrder.indexOf(a.fromPrice.currency) - currencyOrder.indexOf(b.fromPrice.currency);
      return byCurrency || b.fromPrice.amount - a.fromPrice.amount;
    },
    'days-asc': (a, b) =>
      a.typicalDays.min - b.typicalDays.min || a.typicalDays.max - b.typicalDays.max,
    'days-desc': (a, b) =>
      b.typicalDays.max - a.typicalDays.max || b.typicalDays.min - a.typicalDays.min,
    name: (a, b) => a.name.localeCompare(b.name, 'en'),
  };

  return {
    departures,

    listRegions(): Region[] {
      return copy(regions);
    },

    listDestinations(q: DestinationQuery = {}): Destination[] {
      const sort = sorters[q.sort ?? 'popular'];
      return copy(
        destinationSeeds
          .map(toDestination)
          .filter((d) => matchesQuery(d, q))
          .sort((a, b) => sort(a, b) || a.name.localeCompare(b.name, 'en')),
      );
    },

    getDestination(slug: string): DestinationDetail | null {
      const seed = destinationSeeds.find((d) => d.slug === slug);
      if (!seed) return null;
      const pkgs = packagesOf(seed.id).map(summary);
      const guideIds = new Set([
        ...guides.filter((g) => g.destinationIds.includes(seed.id)).map((g) => g.id),
        ...pkgs.flatMap((p) => (p.guideId ? [p.guideId] : [])),
      ]);
      return copy({
        ...toDestination(seed),
        region: region(seed.regionId),
        packages: pkgs.sort((a, b) => a.durationDays - b.durationDays),
        guides: guides.filter((g) => guideIds.has(g.id)),
      });
    },

    listDestinationSlugs(): string[] {
      return destinationSeeds.map((d) => d.slug);
    },

    findPackage(slug: string): Package | null {
      return packages.find((p) => p.slug === slug) ?? null;
    },

    getPackage(slug: string): PackageDetail | null {
      const p = packages.find((x) => x.slug === slug);
      if (!p) return null;
      const seed = destinationSeeds.find((d) => d.id === p.destinationId);
      const agency = agencyById.get(p.agencyId);
      if (!seed || !agency) throw new Error(`Sample data: broken package ${p.id}`);
      return copy({
        ...p,
        agency,
        guide: p.guideId ? (guideById.get(p.guideId) ?? null) : null,
        destination: toDestination(seed),
        region: region(seed.regionId),
        departures: departuresOf(p.id),
      });
    },

    listPackages(): PackageSummary[] {
      // '~' sorts after every date, so packages without an open date go last.
      const key = (p: PackageSummary) => p.nextDeparture?.startDate ?? '~';
      return copy(
        packages.map(summary).sort((a, b) => {
          if (key(a) !== key(b)) return key(a) < key(b) ? -1 : 1;
          return a.title.localeCompare(b.title, 'en');
        }),
      );
    },

    listPackageSlugs(): string[] {
      return packages.map((p) => p.slug);
    },

    listGuides(q: GuideQuery = {}): Guide[] {
      const dst = q.destination ? destinationSeeds.find((d) => d.slug === q.destination) : null;
      if (q.destination && !dst) return [];
      return copy(
        guides
          .filter((g) => !dst || g.destinationIds.includes(dst.id))
          .filter((g) => !q.language || g.languages.includes(q.language))
          .sort((a, b) => a.name.localeCompare(b.name, 'en')),
      );
    },

    getGuide(slug: string): GuideDetail | null {
      const g = guides.find((x) => x.slug === slug);
      if (!g) return null;
      return copy({
        ...g,
        agency: g.agencyId ? (agencyById.get(g.agencyId) ?? null) : null,
        destinations: destinationSeeds
          .filter((d) => g.destinationIds.includes(d.id))
          .map(toDestination),
        packages: packages.filter((p) => p.guideId === g.id).map(summary),
      });
    },

    listGuideSlugs(): string[] {
      return guides.map((g) => g.slug);
    },
  };
}

export type Catalog = ReturnType<typeof createCatalog>;
