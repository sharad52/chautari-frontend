import 'server-only';
import type { StaticImageData } from 'next/image';
import { photos, type PhotoKey } from './photos';
import { en } from '@/i18n/en';
import {
  destinations as destinationSeeds,
  guides as guideSeeds,
  makeDepartures,
  packages as packageSeeds,
  regions as regionSeeds,
} from '@/lib/mock-data';
import {
  type AdminHomepageSection,
  type AdminSiteSettings,
  type ImageRef,
  type RouteDay,
} from '@/lib/schemas';
import type { RouteDay as LegacyRouteDay } from '@/types/domain';
import type { Meta } from './collection';
import { seedId } from './ids';
import type {
  DepartureRecord,
  DestinationRecord,
  GuideRecord,
  MediaRecord,
  PackageRecord,
  RouteRecord,
} from './store';

/**
 * The first state of the mock: today's hardcoded content (sample catalog,
 * photos, home page copy, contact details), so the site looks the same when
 * it starts reading from the API.
 */

const seedMeta = (key: string, at: string): Meta => ({
  id: seedId(key),
  status: 'published',
  version: 1,
  createdAt: at,
  updatedAt: at,
  publishedAt: at,
  createdBy: null,
  updatedBy: null,
});

/** Next gives StaticImageData; Vitest gives the file path as a string. */
function imageInfo(src: StaticImageData | string) {
  if (typeof src === 'string') return { url: src, width: 1600, height: 1067, blur: null };
  const blur = src.blurDataURL && src.blurDataURL.length <= 1400 ? src.blurDataURL : null;
  return { url: src.src, width: src.width, height: src.height, blur };
}

const mediaId = (key: PhotoKey) => seedId(`media-${key}`);

function seedMedia(at: string): MediaRecord[] {
  return (Object.keys(photos) as PhotoKey[]).map((key) => {
    const photo = photos[key];
    const info = imageInfo(photo.src as StaticImageData | string);
    return {
      id: mediaId(key),
      filename: `${key}.jpg`,
      mimeType: 'image/jpeg',
      bytes: 250_000,
      width: info.width,
      height: info.height,
      url: info.url,
      blurDataUrl: info.blur,
      defaultAlt: photo.alt,
      credit: photo.credit,
      createdAt: at,
      version: 1,
    };
  });
}

function photoRef(key: string): ImageRef | null {
  if (!(key in photos) || key === 'hero') return null;
  const photo = photos[key as PhotoKey];
  return { mediaId: mediaId(key as PhotoKey), alt: photo.alt };
}

const toRouteDay = (d: LegacyRouteDay): RouteDay => ({
  day: d.day,
  title: d.title,
  description: d.description,
  from: d.from,
  to: d.to,
  altitudeM: d.altitudeM,
  walkingHours: d.walkingHours ?? null,
  distanceKm: null,
  stay: 'teahouse',
  meals: ['breakfast', 'lunch', 'dinner'],
  coords: d.coords,
});

const routeKey = (destinationKey: string) => `route-${destinationKey}`;

function seedRoutes(at: string): RouteRecord[] {
  return destinationSeeds.map((d) => ({
    ...seedMeta(routeKey(d.id), at),
    slug: `${d.slug}-route`,
    name: `${d.name} route`,
    destinationId: seedId(d.id),
    summary: '',
    distanceKm: null,
    days: d.route.map(toRouteDay),
  }));
}

function seedDestinations(at: string): DestinationRecord[] {
  return destinationSeeds.map((d) => ({
    ...seedMeta(d.id, at),
    slug: d.slug,
    name: d.name,
    regionId: seedId(d.regionId),
    summary: d.summary,
    description: d.overview,
    difficulty: d.difficulty,
    typicalDays: d.typicalDays,
    maxAltitudeM: d.maxAltitudeM,
    bestSeasons: d.bestSeasons,
    permits: [],
    startPoint: d.startPoint,
    endPoint: d.endPoint,
    referenceRouteId: seedId(routeKey(d.id)),
    coverImage: photoRef(d.slug),
    gallery: [],
    popularity: d.popularity,
    seo: {},
  }));
}

function seedGuides(at: string): GuideRecord[] {
  return guideSeeds.map((g) => ({
    ...seedMeta(g.id, at),
    slug: g.slug,
    name: g.name,
    photo: null,
    bio: g.bio,
    languages: g.languages,
    yearsExperience: g.yearsExperience,
    destinationIds: g.destinationIds.map(seedId),
    availability: 'available',
    availabilityNote: '',
    licenceNumber: null,
    contact: {},
  }));
}

function seedPackages(at: string): PackageRecord[] {
  return packageSeeds.map((p) => ({
    ...seedMeta(p.id, at),
    slug: p.slug,
    title: p.title,
    destinationId: seedId(p.destinationId),
    routeId: seedId(routeKey(p.destinationId)),
    guideIds: p.guideId ? [seedId(p.guideId)] : [],
    durationDays: p.durationDays,
    pricePerPerson: p.pricePerPerson,
    groupSize: p.groupSize,
    included: p.included,
    notIncluded: p.notIncluded,
    cancellationPolicy: '',
    coverImage: null,
    seo: {},
  }));
}

function seedDepartures(today: string): DepartureRecord[] {
  return makeDepartures(today).map((d) => ({
    id: seedId(d.id),
    packageId: seedId(d.packageId),
    startDate: d.startDate,
    seatsTotal: d.seatsTotal,
    seatsHeld: 0,
    seatsBooked: d.status === 'sold_out' ? d.seatsTotal : d.seatsTotal - d.seatsLeft,
    status: d.status === 'cancelled' ? 'cancelled' : 'open',
    version: 1,
  }));
}

/**
 * Sample contact details: example.com and a placeholder number that reaches
 * no one. The owner replaces them in /admin/settings.
 */
const sampleContact = {
  email: 'hello@example.com',
  phone: '+9770000000000',
  whatsapp: '+9770000000000',
  address: 'Thamel, Kathmandu, Nepal',
  hours: 'Sunday to Friday, 9 am to 5 pm, Nepal time',
};
const sampleSocial = {
  facebook: 'https://example.com/facebook',
  instagram: 'https://example.com/instagram',
  youtube: 'https://example.com/youtube',
  tiktok: 'https://example.com/tiktok',
  x: 'https://example.com/x',
  tripadvisor: 'https://example.com/tripadvisor',
};

function seedSiteSettings(at: string): AdminSiteSettings {
  const nav = en.nav;
  const navLinks = [
    { label: nav.destinations.label, href: '/destinations' },
    { label: nav.packages.label, href: '/packages' },
    { label: nav.whenToGo.label, href: '/when-to-go' },
    { label: nav.guides.label, href: '/guides' },
    { label: nav.contact.label, href: '/contact' },
  ];
  return {
    siteName: en.site.name,
    tagline: en.site.tagline,
    logo: null,
    defaultSeo: {
      title: `${en.site.name}: ${en.site.tagline}`,
      description: en.site.description,
      ogImageId: mediaId('hero'),
    },
    contact: { ...sampleContact },
    social: { ...sampleSocial },
    navLinks,
    footerLinks: [...navLinks, { label: nav.findBooking.label, href: '/account/bookings' }],
    footerAbout: en.footer.about,
    emergencyNumbers: en.contact.urgent.numbers.map((n) => ({ ...n })),
    regions: regionSeeds.map((r, position) => ({
      id: seedId(r.id),
      slug: r.slug,
      name: r.name,
      summary: r.summary,
      position,
    })),
    notice: null,
    // Stand-in videos by other trekkers; the owner replaces them in /admin/settings.
    pageVideos: {
      destinations: {
        youtubeId: 'gFVL2DdbJgs',
        title: 'The Everest Base Camp trek, start to finish',
      },
      packages: { youtubeId: 'sEIhc_ozhr8', title: 'The Annapurna Base Camp trek in 4K' },
      whenToGo: { youtubeId: 'gTL7TTkBsIo', title: 'Trekking to Annapurna Base Camp' },
      guides: { youtubeId: '-gbfB3OKxis', title: 'Five days on the Langtang trek' },
      contact: { youtubeId: 'mnFEwBaIZU4', title: 'The Langtang valley trek' },
    },
    version: 1,
    updatedAt: at,
    updatedBy: null,
  };
}

function seedHomepage(at: string): AdminHomepageSection[] {
  const h = en.home;
  const meta = (position: number, visible = true) => ({
    position,
    visible,
    version: 1,
    updatedAt: at,
    updatedBy: null,
  });
  return [
    {
      type: 'hero',
      data: {
        eyebrow: h.hero.eyebrow,
        title: h.hero.title,
        lead: h.hero.lead,
        image: { mediaId: mediaId('hero'), alt: photos.hero.alt },
        searchPlaceholder: h.hero.searchPlaceholder,
        popularSearches: [
          { label: 'Everest', href: '/destinations?region=everest' },
          { label: 'Annapurna', href: '/destinations?region=annapurna' },
          { label: 'Langtang', href: '/destinations?region=langtang' },
          { label: 'Under 10 days', href: '/destinations?maxDays=10' },
        ],
      },
      ...meta(0),
    },
    {
      type: 'nextDepartures',
      data: { title: h.packages.title, lead: h.packages.lead, limit: 3 },
      ...meta(3),
    },
    {
      type: 'valueProps',
      data: { title: h.values.title, items: h.values.items.map((i) => ({ ...i })) },
      ...meta(6),
    },
    {
      type: 'popularDestinations',
      data: { title: h.popular.title, lead: h.popular.lead, destinationIds: [] },
      ...meta(1),
    },
    { type: 'regions', data: { title: h.regions.title, lead: h.regions.lead }, ...meta(5) },
    {
      type: 'howItWorks',
      data: { title: h.steps.title, steps: h.steps.items.map((i) => ({ ...i })) },
      ...meta(4),
    },
    {
      type: 'guidesCta',
      data: {
        title: h.guides.title,
        body: h.guides.body,
        points: [...h.guides.points],
        ctaLabel: h.guides.cta,
      },
      ...meta(2),
    },
    // Not on today's home page: there are no testimonials or FAQs yet.
    {
      type: 'testimonials',
      data: { title: 'What trekkers say', testimonialIds: [] },
      ...meta(7, false),
    },
    { type: 'faq', data: { title: 'Questions before you book', faqIds: [] }, ...meta(8, false) },
  ];
}

export function createSeed(at: string, today: string) {
  return {
    media: seedMedia(at),
    routes: seedRoutes(at),
    destinations: seedDestinations(at),
    guides: seedGuides(at),
    packages: seedPackages(at),
    departures: seedDepartures(today),
    siteSettings: seedSiteSettings(at),
    homepage: seedHomepage(at),
  };
}
