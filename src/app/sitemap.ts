import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';
import { publishedSlugs } from '@/server/public/pages';

/** Public pages only. Booking and lookup pages are noindex and left out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { destinations, packages, guides, pages } = await publishedSlugs();
  const url = (path: string) => new URL(path, env.siteUrl).toString();
  return [
    { url: url('/'), changeFrequency: 'weekly', priority: 1 },
    { url: url('/destinations'), changeFrequency: 'weekly', priority: 0.9 },
    { url: url('/packages'), changeFrequency: 'daily', priority: 0.9 },
    { url: url('/when-to-go'), changeFrequency: 'monthly', priority: 0.6 },
    { url: url('/guides'), changeFrequency: 'weekly', priority: 0.7 },
    { url: url('/contact'), changeFrequency: 'monthly', priority: 0.5 },
    { url: url('/faqs'), changeFrequency: 'monthly', priority: 0.5 },
    ...destinations.map((s) => ({
      url: url(`/destinations/${s}`),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...packages.map((s) => ({
      url: url(`/packages/${s}`),
      changeFrequency: 'daily' as const,
      priority: 0.7,
    })),
    ...guides.map((s) => ({
      url: url(`/guides/${s}`),
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    })),
    ...pages.map((s) => ({
      url: url(`/${s}`),
      changeFrequency: 'monthly' as const,
      priority: 0.4,
    })),
  ];
}
