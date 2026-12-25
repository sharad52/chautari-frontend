import 'server-only';
import { departureBlockReason } from '@/lib/booking-rules';
import { currencyOrder } from '@/lib/money';
import type {
  ImageRef,
  PublicDeparture,
  PublicDestination,
  PublicGuide,
  PublicHomepageSection,
  PublicImage,
  PublicPackage,
  PublicPackageSummary,
  Region,
} from '@/lib/schemas';
import { BackendError } from '../errors';
import type { PublicApi } from '../types';
import { paginate } from './collection';
import { byFaqPosition, type MockContent } from './content';
import type {
  ContentState,
  DepartureRecord,
  DestinationRecord,
  GuideRecord,
  PackageRecord,
} from './store';

/**
 * Public reads. Only published items, and only through these projections,
 * so admin-only fields (a guide's licence and contact, drafts, versions)
 * never leave the mock.
 */

const normalise = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

function matchesWords(text: string, q: string | undefined): boolean {
  if (!q) return true;
  const hay = normalise(text);
  return normalise(q)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

function sorter<T>(
  sorts: Record<string, (a: T, b: T) => number>,
  key: string | undefined,
  fallback: string,
) {
  const fn = sorts[key ?? fallback];
  if (!fn) {
    throw new BackendError(422, 'validation', {
      fields: [{ path: 'sort', code: 'invalid_value', message: 'Unknown sort' }],
    });
  }
  return fn;
}

export function createPublicApi(
  content: MockContent,
  state: ContentState,
  today: () => string,
): PublicApi {
  const c = content.collections;
  const published = <T extends { status: string }>(items: T[]) =>
    items.filter((i) => i.status === 'published');
  const clone = <T>(v: T): T => structuredClone(v);

  const regions = (): Region[] =>
    [...state.siteSettings.regions].sort((a, b) => a.position - b.position);
  const regionBySlug = (slug: string) => regions().find((r) => r.slug === slug);

  function image(ref: ImageRef | null | undefined): PublicImage | null {
    const media = ref ? state.media.get(ref.mediaId) : undefined;
    if (!ref || !media) return null;
    return {
      url: media.url,
      alt: ref.alt,
      width: media.width,
      height: media.height,
      blurDataUrl: media.blurDataUrl,
      credit: media.credit,
    };
  }
  const imageById = (id: string | null | undefined) => {
    const media = id ? state.media.get(id) : undefined;
    return media ? image({ mediaId: media.id, alt: media.defaultAlt }) : null;
  };

  // ---------------------------------------------------------------- visibility

  const liveDestinations = () => published(c.destinations.values());
  const isLiveDestination = (id: string) => c.destinations.find(id)?.status === 'published';
  const livePackages = () =>
    published(c.packages.values()).filter((p) => isLiveDestination(p.destinationId));
  const liveGuides = () => published(c.guides.values());

  // ---------------------------------------------------------------- projections

  function toDeparture(d: DepartureRecord): PublicDeparture {
    const seatsLeft = Math.max(0, d.seatsTotal - d.seatsBooked - d.seatsHeld);
    const status =
      d.status === 'cancelled'
        ? 'cancelled'
        : d.status === 'closed' || seatsLeft === 0
          ? 'sold_out'
          : 'open';
    return {
      id: d.id,
      packageId: d.packageId,
      startDate: d.startDate,
      seatsTotal: d.seatsTotal,
      seatsLeft,
      status,
    };
  }

  function toDestination(d: DestinationRecord): PublicDestination {
    const route = d.referenceRouteId ? c.routes.find(d.referenceRouteId) : undefined;
    return {
      id: d.id,
      slug: d.slug,
      name: d.name,
      regionId: d.regionId,
      summary: d.summary,
      description: d.description,
      difficulty: d.difficulty,
      typicalDays: d.typicalDays,
      maxAltitudeM: d.maxAltitudeM,
      bestSeasons: d.bestSeasons,
      permits: d.permits,
      startPoint: d.startPoint,
      endPoint: d.endPoint,
      route: route ? route.days : [],
      coverImage: image(d.coverImage),
      gallery: d.gallery.map(image).filter((i): i is PublicImage => i !== null),
      fromPrice: content.fromPrice(d.id),
      popularity: d.popularity,
      seo: d.seo,
    };
  }

  function toGuide(g: GuideRecord): PublicGuide {
    return {
      id: g.id,
      slug: g.slug,
      name: g.name,
      photo: image(g.photo),
      bio: g.bio,
      languages: g.languages,
      yearsExperience: g.yearsExperience,
      destinationIds: g.destinationIds.filter(isLiveDestination),
      availability: g.availability,
      availabilityNote: g.availabilityNote,
    };
  }

  const liveGuidesById = (ids: string[]) =>
    ids.flatMap((id) => {
      const g = c.guides.find(id);
      return g && g.status === 'published' ? [toGuide(g)] : [];
    });

  function toPackage(p: PackageRecord): PublicPackage {
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      destinationId: p.destinationId,
      routeId: p.routeId,
      guideIds: liveGuidesById(p.guideIds).map((g) => g.id),
      durationDays: p.durationDays,
      pricePerPerson: p.pricePerPerson,
      groupSize: p.groupSize,
      included: p.included,
      notIncluded: p.notIncluded,
      cancellationPolicy: p.cancellationPolicy,
      itinerary: c.routes.find(p.routeId)?.days ?? [],
      coverImage: image(p.coverImage),
      seo: p.seo,
    };
  }

  const departures = (packageId: string) => content.departuresOf(packageId).map(toDeparture);

  function toSummary(p: PackageRecord): PublicPackageSummary {
    const next = departures(p.id).find((d) => departureBlockReason(d, today()) === null) ?? null;
    return { ...toPackage(p), guides: liveGuidesById(p.guideIds), nextDeparture: next };
  }

  // ---------------------------------------------------------------- sorting

  const rank = (m: PublicDestination['fromPrice']) =>
    m ? currencyOrder.indexOf(m.currency) : currencyOrder.length;
  const destinationSorts: Record<string, (a: PublicDestination, b: PublicDestination) => number> = {
    popular: (a, b) => b.popularity - a.popularity,
    name: (a, b) => a.name.localeCompare(b.name, 'en'),
    'price-asc': (a, b) =>
      rank(a.fromPrice) - rank(b.fromPrice) ||
      (a.fromPrice?.amount ?? 0) - (b.fromPrice?.amount ?? 0),
    'price-desc': (a, b) =>
      rank(a.fromPrice) - rank(b.fromPrice) ||
      (b.fromPrice?.amount ?? 0) - (a.fromPrice?.amount ?? 0),
    'days-asc': (a, b) =>
      a.typicalDays.min - b.typicalDays.min || a.typicalDays.max - b.typicalDays.max,
    'days-desc': (a, b) =>
      b.typicalDays.max - a.typicalDays.max || b.typicalDays.min - a.typicalDays.min,
  };
  const packageSorts: Record<string, (a: PublicPackageSummary, b: PublicPackageSummary) => number> =
    {
      departure: (a, b) =>
        (a.nextDeparture?.startDate ?? '9999').localeCompare(b.nextDeparture?.startDate ?? '9999'),
      'price-asc': (a, b) =>
        currencyOrder.indexOf(a.pricePerPerson.currency) -
          currencyOrder.indexOf(b.pricePerPerson.currency) ||
        a.pricePerPerson.amount - b.pricePerPerson.amount,
      'days-asc': (a, b) => a.durationDays - b.durationDays,
      title: (a, b) => a.title.localeCompare(b.title, 'en'),
    };
  const guideSorts: Record<string, (a: PublicGuide, b: PublicGuide) => number> = {
    name: (a, b) => a.name.localeCompare(b.name, 'en'),
    experience: (a, b) => b.yearsExperience - a.yearsExperience,
  };

  // ---------------------------------------------------------------- API

  return {
    async siteSettings() {
      const s = state.siteSettings;
      return clone({
        siteName: s.siteName,
        tagline: s.tagline,
        logo: image(s.logo),
        defaultSeo: {
          title: s.defaultSeo.title,
          description: s.defaultSeo.description,
          ogImage: imageById(s.defaultSeo.ogImageId),
        },
        contact: s.contact,
        social: s.social,
        navLinks: s.navLinks,
        footerLinks: s.footerLinks,
        footerAbout: s.footerAbout,
        emergencyNumbers: s.emergencyNumbers,
        notice: s.notice,
        pageVideos: s.pageVideos,
      });
    },

    async homepage() {
      return clone(
        [...state.homepage]
          .filter((s) => s.visible)
          .sort((a, b) => a.position - b.position)
          .map((s): PublicHomepageSection => {
            if (s.type === 'hero') {
              const hero = image(s.data.image);
              if (!hero) throw new BackendError(500, 'server');
              return { type: 'hero', position: s.position, data: { ...s.data, image: hero } };
            }
            return { type: s.type, position: s.position, data: s.data } as PublicHomepageSection;
          }),
      );
    },

    async regions() {
      return clone(regions());
    },

    async listDestinations(q) {
      const region = q.region ? regionBySlug(q.region) : undefined;
      const sort = sorter(destinationSorts, q.sort, 'popular');
      const items = liveDestinations()
        .filter((d) => !q.region || d.regionId === region?.id)
        .filter((d) => !q.difficulty || d.difficulty === q.difficulty)
        .filter((d) => q.minDays === undefined || d.typicalDays.max >= q.minDays)
        .filter((d) => q.maxDays === undefined || d.typicalDays.min <= q.maxDays)
        .filter(
          (d) =>
            q.budgetMax === undefined ||
            content.collections.packages
              .values()
              .some(
                (p) =>
                  p.destinationId === d.id &&
                  p.status === 'published' &&
                  p.pricePerPerson.currency === (q.currency ?? 'USD') &&
                  p.pricePerPerson.amount <= (q.budgetMax ?? 0),
              ),
        )
        .map(toDestination)
        .filter((d) => {
          const regionName = regions().find((r) => r.id === d.regionId)?.name ?? '';
          const stops = d.route.map((r) => r.to).join(' ');
          return matchesWords(
            `${d.name} ${regionName} ${d.summary} ${d.startPoint} ${d.endPoint} ${stops}`,
            q.q,
          );
        })
        .sort((a, b) => sort(a, b) || a.name.localeCompare(b.name, 'en'));
      return clone(paginate(items, q.page, q.pageSize));
    },

    async getDestination(slug) {
      const d = liveDestinations().find((x) => x.slug === slug);
      const region = d ? regions().find((r) => r.id === d.regionId) : undefined;
      if (!d || !region) return null;
      const packages = livePackages()
        .filter((p) => p.destinationId === d.id)
        .map(toSummary)
        .sort((a, b) => a.durationDays - b.durationDays);
      const guideIds = new Set([
        ...liveGuides()
          .filter((g) => g.destinationIds.includes(d.id))
          .map((g) => g.id),
        ...packages.flatMap((p) => p.guideIds),
      ]);
      const guides = liveGuides()
        .filter((g) => guideIds.has(g.id))
        .map(toGuide);
      return clone({ ...toDestination(d), region, packages, guides });
    },

    async listPackages(q) {
      const destination = q.destination
        ? liveDestinations().find((d) => d.slug === q.destination)
        : undefined;
      const region = q.region ? regionBySlug(q.region) : undefined;
      const sort = sorter(packageSorts, q.sort, 'departure');
      const items = livePackages()
        .filter((p) => !q.destination || p.destinationId === destination?.id)
        .filter((p) => !q.region || c.destinations.find(p.destinationId)?.regionId === region?.id)
        .filter((p) =>
          matchesWords(`${p.title} ${c.destinations.find(p.destinationId)?.name ?? ''}`, q.q),
        )
        .map(toSummary)
        .sort((a, b) => sort(a, b) || a.title.localeCompare(b.title, 'en'));
      return clone(paginate(items, q.page, q.pageSize));
    },

    async getPackage(slug) {
      const p = livePackages().find((x) => x.slug === slug);
      const d = p ? c.destinations.find(p.destinationId) : undefined;
      const region = d ? regions().find((r) => r.id === d.regionId) : undefined;
      if (!p || !d || !region) return null;
      return clone({
        ...toPackage(p),
        guides: liveGuidesById(p.guideIds),
        destination: toDestination(d),
        region,
        departures: departures(p.id),
      });
    },

    async listGuides(q) {
      const destination = q.destination
        ? liveDestinations().find((d) => d.slug === q.destination)
        : undefined;
      const sort = sorter(guideSorts, q.sort, 'name');
      const items = liveGuides()
        .filter(
          (g) =>
            !q.destination ||
            (destination !== undefined && g.destinationIds.includes(destination.id)),
        )
        .filter((g) => !q.language || g.languages.includes(q.language))
        .filter((g) => matchesWords(`${g.name} ${g.bio}`, q.q))
        .map(toGuide)
        .sort((a, b) => sort(a, b) || a.name.localeCompare(b.name, 'en'));
      return clone(paginate(items, q.page, q.pageSize));
    },

    async getGuide(slug) {
      const g = liveGuides().find((x) => x.slug === slug);
      if (!g) return null;
      return clone({
        ...toGuide(g),
        destinations: liveDestinations()
          .filter((d) => g.destinationIds.includes(d.id))
          .map(toDestination),
        packages: livePackages()
          .filter((p) => p.guideIds.includes(g.id))
          .map(toSummary),
      });
    },

    async getPage(slug) {
      const p = published(c.pages.values()).find((x) => x.slug === slug);
      return p
        ? clone({
            slug: p.slug,
            title: p.title,
            summary: p.summary,
            body: p.body,
            seo: p.seo,
            updatedAt: p.updatedAt,
          })
        : null;
    },

    async listFaqs(q) {
      const scope = q.scope ?? 'general';
      const target =
        scope === 'destination'
          ? liveDestinations().find((d) => d.slug === q.slug)?.id
          : scope === 'package'
            ? livePackages().find((p) => p.slug === q.slug)?.id
            : undefined;
      return clone(
        published(c.faqs.values())
          .filter((f) => {
            if (f.scope.type !== scope) return false;
            if (f.scope.type === 'destination') return f.scope.destinationId === target;
            if (f.scope.type === 'package') return f.scope.packageId === target;
            return true;
          })
          .sort((a, b) => byFaqPosition(a, b) || a.id.localeCompare(b.id))
          .map((f) => ({ id: f.id, question: f.question, answer: f.answer, category: f.category })),
      );
    },

    async listTestimonials(q) {
      const destination = q.destination
        ? liveDestinations().find((d) => d.slug === q.destination)
        : undefined;
      const items = published(c.testimonials.values())
        .filter((t) => !q.destination || t.destinationId === destination?.id)
        .sort((a, b) => b.tripMonth.localeCompare(a.tripMonth))
        .map((t) => ({
          id: t.id,
          authorName: t.authorName,
          authorCountry: t.authorCountry,
          quote: t.quote,
          rating: t.rating,
          tripMonth: t.tripMonth,
          destinationSlug:
            (t.destinationId && liveDestinations().find((d) => d.id === t.destinationId)?.slug) ||
            null,
          photo: image(t.photo),
        }));
      return clone(paginate(items, q.page, q.pageSize));
    },

    async sitemap() {
      const entry = (x: { slug: string; updatedAt: string }) => ({
        slug: x.slug,
        updatedAt: x.updatedAt,
      });
      return clone({
        destinations: liveDestinations().map(entry),
        packages: livePackages().map(entry),
        guides: liveGuides().map(entry),
        pages: published(c.pages.values()).map(entry),
      });
    },
  };
}
