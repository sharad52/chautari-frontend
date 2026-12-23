import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Booking steps and lookups are personal and noindex; no need to crawl them.
      disallow: [
        '/booking/',
        '/account',
        '/payments/',
        '/mock-checkout/',
        '/packages/*/book',
        '/bookings/',
      ],
    },
    sitemap: new URL('/sitemap.xml', env.siteUrl).toString(),
  };
}
