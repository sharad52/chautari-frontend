import { z } from 'zod';
import { YOUTUBE_ID } from '@/lib/youtube';
import { regionSchema } from './catalog';
import {
  adminMetaShape,
  countryCodeSchema,
  creditSchema,
  emailSchema,
  httpsUrlSchema,
  imageRefSchema,
  internalPathSchema,
  linkSchema,
  pageOf,
  phoneSchema,
  publicImageSchema,
  richTextSchema,
  seoSchema,
  slugSchema,
  timestampSchema,
  uuidSchema,
  versionSchema,
  yearMonthSchema,
} from './common';

/** Media, site settings, homepage, pages, FAQs and testimonials. */

// ---------------------------------------------------------------- media

export const imageMimeSchema = z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const mediaSchema = z.object({
  id: uuidSchema,
  filename: z.string().max(120),
  mimeType: imageMimeSchema,
  bytes: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
  width: z.number().int().min(1).max(8000),
  height: z.number().int().min(1).max(8000),
  url: z.string().min(1),
  blurDataUrl: z.string().max(1400).nullable(),
  defaultAlt: z.string().max(200),
  credit: creditSchema.nullable(),
  usedBy: z.array(z.object({ type: z.string(), id: z.string(), title: z.string() })),
  createdAt: timestampSchema,
  version: versionSchema,
});
export const mediaUpdateSchema = z.object({
  version: versionSchema,
  defaultAlt: z.string().trim().max(200).optional(),
  credit: creditSchema.nullable().optional(),
});
export const mediaPageSchema = pageOf(mediaSchema);

// ---------------------------------------------------------------- site settings

/** A YouTube video shown behind a Watch button in a menu page's header. */
export const pageVideoSchema = z.object({
  youtubeId: z.string().regex(YOUTUBE_ID, 'Paste a link to a YouTube video.'),
  title: z.string().trim().min(2).max(80),
});
export const pageVideosSchema = z
  .object({
    destinations: pageVideoSchema.optional(),
    packages: pageVideoSchema.optional(),
    whenToGo: pageVideoSchema.optional(),
    guides: pageVideoSchema.optional(),
    contact: pageVideoSchema.optional(),
  })
  .default({});

const siteSettingsShape = {
  siteName: z.string().trim().min(2).max(60),
  tagline: z.string().max(120).default(''),
  logo: imageRefSchema.nullable().default(null),
  defaultSeo: z.object({
    title: z.string().trim().min(2).max(60),
    description: z.string().trim().min(50).max(160),
    ogImageId: uuidSchema.nullable().optional(),
  }),
  contact: z.object({
    email: emailSchema.optional(),
    phone: phoneSchema.optional(),
    whatsapp: phoneSchema.optional(),
    address: z.string().max(200).optional(),
    hours: z.string().max(120).optional(),
  }),
  social: z.object({
    facebook: httpsUrlSchema.optional(),
    instagram: httpsUrlSchema.optional(),
    youtube: httpsUrlSchema.optional(),
    tiktok: httpsUrlSchema.optional(),
    x: httpsUrlSchema.optional(),
    tripadvisor: httpsUrlSchema.optional(),
  }),
  navLinks: z.array(linkSchema).max(8),
  footerLinks: z.array(linkSchema).max(12),
  footerAbout: z.string().max(300).default(''),
  emergencyNumbers: z
    .array(
      z.object({ label: z.string().trim().min(2).max(40), number: z.string().regex(/^\d{2,15}$/) }),
    )
    .max(6),
  regions: z.array(regionSchema).min(1).max(20),
  notice: z.string().max(200).nullable().default(null),
  pageVideos: pageVideosSchema,
};
export const siteSettingsUpdateSchema = z.object({ ...siteSettingsShape, version: versionSchema });
export const adminSiteSettingsSchema = z.object({
  ...siteSettingsShape,
  version: versionSchema,
  updatedAt: timestampSchema,
  updatedBy: z.string().nullable().optional(),
});
export const publicSiteSettingsSchema = z.object({
  siteName: z.string(),
  tagline: z.string(),
  logo: publicImageSchema.nullable(),
  defaultSeo: z.object({
    title: z.string(),
    description: z.string(),
    ogImage: publicImageSchema.nullable(),
  }),
  contact: siteSettingsShape.contact,
  social: siteSettingsShape.social,
  navLinks: z.array(linkSchema),
  footerLinks: z.array(linkSchema),
  footerAbout: z.string(),
  emergencyNumbers: siteSettingsShape.emergencyNumbers,
  notice: z.string().nullable(),
  pageVideos: pageVideosSchema,
});

// ---------------------------------------------------------------- homepage

export const homepageSectionTypes = [
  'hero',
  'nextDepartures',
  'valueProps',
  'popularDestinations',
  'regions',
  'howItWorks',
  'guidesCta',
  'testimonials',
  'faq',
] as const;
export const homepageSectionTypeSchema = z.enum(homepageSectionTypes);

const titleBody = z.object({ title: z.string().trim().min(2).max(60), body: z.string().max(300) });
const sectionTitle = z.string().trim().min(2).max(80);
const sectionLead = z.string().max(200).default('');

/** Section data per type. `image` is an ImageRef for the admin, a PublicImage on the site. */
function sectionDataShapes<I extends z.ZodType>(image: I) {
  return {
    hero: z.object({
      eyebrow: z.string().max(40).default(''),
      title: z.string().trim().min(5).max(80),
      lead: z.string().max(200).default(''),
      image,
      searchPlaceholder: z.string().max(60).default(''),
      popularSearches: z
        .array(z.object({ label: z.string().trim().min(2).max(30), href: internalPathSchema }))
        .max(6),
    }),
    nextDepartures: z.object({
      title: sectionTitle,
      lead: sectionLead,
      limit: z.number().int().min(1).max(12),
    }),
    valueProps: z.object({ title: sectionTitle, items: z.array(titleBody).min(1).max(6) }),
    popularDestinations: z.object({
      title: sectionTitle,
      lead: sectionLead,
      /** Empty: by popularity. */
      destinationIds: z.array(uuidSchema).max(12),
    }),
    regions: z.object({ title: sectionTitle, lead: sectionLead }),
    howItWorks: z.object({ title: sectionTitle, steps: z.array(titleBody).min(2).max(6) }),
    guidesCta: z.object({
      title: sectionTitle,
      body: z.string().max(300),
      points: z.array(z.string().trim().min(2).max(60)).max(5),
      ctaLabel: z.string().trim().min(2).max(30),
    }),
    /** Empty ids: the latest. */
    testimonials: z.object({ title: sectionTitle, testimonialIds: z.array(uuidSchema).max(12) }),
    /** Empty ids: the general FAQs. */
    faq: z.object({ title: sectionTitle, faqIds: z.array(uuidSchema).max(20) }),
  };
}

const adminDataShapes = sectionDataShapes(imageRefSchema);

function sectionUnion<I extends z.ZodType, E extends z.ZodRawShape>(image: I, extra: E) {
  const shapes = sectionDataShapes(image);
  return z.discriminatedUnion('type', [
    z.object({ type: z.literal('hero'), data: shapes.hero, ...extra }),
    z.object({ type: z.literal('nextDepartures'), data: shapes.nextDepartures, ...extra }),
    z.object({ type: z.literal('valueProps'), data: shapes.valueProps, ...extra }),
    z.object({
      type: z.literal('popularDestinations'),
      data: shapes.popularDestinations,
      ...extra,
    }),
    z.object({ type: z.literal('regions'), data: shapes.regions, ...extra }),
    z.object({ type: z.literal('howItWorks'), data: shapes.howItWorks, ...extra }),
    z.object({ type: z.literal('guidesCta'), data: shapes.guidesCta, ...extra }),
    z.object({ type: z.literal('testimonials'), data: shapes.testimonials, ...extra }),
    z.object({ type: z.literal('faq'), data: shapes.faq, ...extra }),
  ]);
}

/** `{ type, data }` as the admin edits it. */
export const homepageSectionInputSchema = sectionUnion(imageRefSchema, {});
export const adminHomepageSectionSchema = sectionUnion(imageRefSchema, {
  position: z.number().int().min(0).max(20),
  visible: z.boolean(),
  version: versionSchema,
  updatedAt: timestampSchema,
  updatedBy: z.string().nullable().optional(),
});
export const publicHomepageSectionSchema = sectionUnion(publicImageSchema, {
  position: z.number().int().min(0).max(20),
});
/** The data schema for one section type, for `PATCH /admin/homepage/sections/{type}`. */
export const homepageDataSchemaFor = (type: HomepageSectionType) => adminDataShapes[type];
export const homepageSectionUpdateSchema = z.object({ version: versionSchema, data: z.unknown() });

export const homepageOrderRequestSchema = z.object({
  sections: z
    .array(
      z.object({ type: homepageSectionTypeSchema, visible: z.boolean(), version: versionSchema }),
    )
    .length(homepageSectionTypes.length)
    .superRefine((sections, ctx) => {
      if (new Set(sections.map((s) => s.type)).size !== sections.length) {
        ctx.addIssue({ code: 'custom', message: 'Each section appears once' });
      }
      const first = sections[0];
      if (!first || first.type !== 'hero' || !first.visible) {
        ctx.addIssue({ code: 'custom', message: 'The hero stays first and visible', path: [0] });
      }
    }),
});

// ---------------------------------------------------------------- pages

/** Slugs a CMS page at /[slug] may not take: they belong to routes. */
export const reservedPageSlugs = new Set([
  'admin',
  'account',
  'api',
  'auth',
  'booking',
  'bookings',
  'contact',
  'destinations',
  'faqs',
  'forgot-password',
  'guides',
  'login',
  'packages',
  'payments',
  'reset-password',
  'signup',
  'verify-email',
  'when-to-go',
  'opengraph-image',
  'sitemap',
  'robots',
  'icon',
  'apple-icon',
  'favicon',
  'manifest',
  'mock-media',
]);

const pageShape = {
  slug: slugSchema.refine((s) => !reservedPageSlugs.has(s), 'This address is used by the site'),
  title: z.string().trim().min(2).max(120),
  summary: z.string().max(300).default(''),
  body: richTextSchema(20_000, 1),
  seo: seoSchema.default({}),
};
export const pageInputSchema = z.object(pageShape);
export const pageUpdateSchema = z.object({ ...pageShape, version: versionSchema });
export const adminPageSchema = z.object({ ...adminMetaShape, ...pageShape });
export const publicPageSchema = z.object({
  slug: slugSchema,
  title: z.string(),
  summary: z.string(),
  body: z.string(),
  seo: seoSchema.optional(),
  updatedAt: timestampSchema.optional(),
});

// ---------------------------------------------------------------- FAQs

export const faqCategorySchema = z.enum(['booking', 'payment', 'trekking', 'safety', 'other']);
export const faqScopeSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('general') }),
  z.object({ type: z.literal('destination'), destinationId: uuidSchema }),
  z.object({ type: z.literal('package'), packageId: uuidSchema }),
]);
const faqShape = {
  question: z.string().trim().min(5).max(200),
  answer: richTextSchema(3000, 5),
  scope: faqScopeSchema,
  category: faqCategorySchema,
  position: z.number().int().min(0).max(999).default(0),
};
export const faqInputSchema = z.object(faqShape);
export const faqUpdateSchema = z.object({ ...faqShape, version: versionSchema });
export const adminFaqSchema = z.object({ ...adminMetaShape, ...faqShape });
/**
 * PUT /admin/faqs/order: the FAQs of one place, top first, each with the
 * version the owner saw. Any stale version refuses the whole order (409).
 */
export const faqOrderSchema = z.object({
  items: z
    .array(z.object({ id: uuidSchema, version: versionSchema }))
    .min(1)
    .max(500)
    .refine((xs) => new Set(xs.map((x) => x.id)).size === xs.length, 'Each FAQ once'),
});
export const publicFaqSchema = z.object({
  id: uuidSchema,
  question: z.string(),
  answer: z.string(),
  category: faqCategorySchema,
});

// ---------------------------------------------------------------- testimonials

const testimonialShape = {
  authorName: z.string().trim().min(2).max(60),
  authorCountry: countryCodeSchema,
  quote: z.string().trim().min(20).max(1000),
  rating: z.number().int().min(1).max(5).nullable().default(null),
  tripMonth: yearMonthSchema,
  destinationId: uuidSchema.nullable().default(null),
  packageId: uuidSchema.nullable().default(null),
  photo: imageRefSchema.nullable().default(null),
  /** Required to publish. */
  consent: z
    .object({
      givenAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      method: z.enum(['email', 'form', 'written']),
    })
    .nullable()
    .default(null),
};
export const testimonialInputSchema = z.object(testimonialShape);
export const testimonialUpdateSchema = z.object({ ...testimonialShape, version: versionSchema });
export const adminTestimonialSchema = z.object({ ...adminMetaShape, ...testimonialShape });
export const publicTestimonialSchema = z.object({
  id: uuidSchema,
  authorName: z.string(),
  authorCountry: countryCodeSchema,
  quote: z.string(),
  rating: z.number().int().nullable(),
  tripMonth: yearMonthSchema,
  destinationSlug: z.string().nullable(),
  photo: publicImageSchema.nullable(),
});

// ---------------------------------------------------------------- sitemap

const sitemapEntries = z.array(z.object({ slug: slugSchema, updatedAt: timestampSchema }));
export const sitemapSchema = z.object({
  destinations: sitemapEntries,
  packages: sitemapEntries,
  guides: sitemapEntries,
  pages: sitemapEntries,
});

export const adminPagePageSchema = pageOf(adminPageSchema);
export const adminFaqPageSchema = pageOf(adminFaqSchema);
export const adminTestimonialPageSchema = pageOf(adminTestimonialSchema);
export const publicTestimonialPageSchema = pageOf(publicTestimonialSchema);

export type Media = z.infer<typeof mediaSchema>;
export type MediaUpdate = z.input<typeof mediaUpdateSchema>;
export type SiteSettingsUpdate = z.input<typeof siteSettingsUpdateSchema>;
export type AdminSiteSettings = z.infer<typeof adminSiteSettingsSchema>;
export type PublicSiteSettings = z.infer<typeof publicSiteSettingsSchema>;
export type HomepageSectionType = z.infer<typeof homepageSectionTypeSchema>;
export type HomepageSectionInput = z.input<typeof homepageSectionInputSchema>;
export type AdminHomepageSection = z.infer<typeof adminHomepageSectionSchema>;
export type PublicHomepageSection = z.infer<typeof publicHomepageSectionSchema>;
export type HomepageOrderRequest = z.infer<typeof homepageOrderRequestSchema>;
export type PageInput = z.input<typeof pageInputSchema>;
export type FaqOrder = z.input<typeof faqOrderSchema>;
export type PageUpdate = z.input<typeof pageUpdateSchema>;
export type AdminPage = z.infer<typeof adminPageSchema>;
export type PublicPage = z.infer<typeof publicPageSchema>;
export type FaqInput = z.input<typeof faqInputSchema>;
export type FaqUpdate = z.input<typeof faqUpdateSchema>;
export type AdminFaq = z.infer<typeof adminFaqSchema>;
export type PublicFaq = z.infer<typeof publicFaqSchema>;
export type TestimonialInput = z.input<typeof testimonialInputSchema>;
export type TestimonialUpdate = z.input<typeof testimonialUpdateSchema>;
export type AdminTestimonial = z.infer<typeof adminTestimonialSchema>;
export type PublicTestimonial = z.infer<typeof publicTestimonialSchema>;
export type Sitemap = z.infer<typeof sitemapSchema>;
