import 'server-only';
import { slugSchema } from '@/lib/schemas';
import { getApi } from '@/server/api';

/** What a public page needs: the stored record minus anything else the backend adds. */
export type PublicPageDto = {
  slug: string;
  title: string;
  summary: string;
  body: string;
  seo: { title: string | null; description: string | null };
};

/** A published page, or null. The address is checked before it reaches the backend. */
export async function getPublicPage(slug: string): Promise<PublicPageDto | null> {
  if (!slugSchema.safeParse(slug).success) return null;
  const p = await getApi().public.getPage(slug);
  if (!p) return null;
  return {
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    body: p.body,
    seo: { title: p.seo?.title ?? null, description: p.seo?.description ?? null },
  };
}

export type SitemapEntries = Record<'destinations' | 'packages' | 'guides' | 'pages', string[]>;

/** Published addresses for the sitemap and generateStaticParams. An outage gives empty lists. */
export async function publishedSlugs(): Promise<SitemapEntries> {
  try {
    const s = await getApi().public.sitemap();
    const slugs = (xs: Array<{ slug: string }>) => xs.map((x) => x.slug);
    return {
      destinations: slugs(s.destinations),
      packages: slugs(s.packages),
      guides: slugs(s.guides),
      pages: slugs(s.pages),
    };
  } catch {
    return { destinations: [], packages: [], guides: [], pages: [] };
  }
}
