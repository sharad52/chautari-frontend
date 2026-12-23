import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DestinationView } from '@/components/destinations/DestinationView';
import { getDictionary } from '@/i18n';
import { env } from '@/lib/env';
import { richTextToPlain } from '@/lib/rich-text';
import { getPublicDestination, publishedDestinationSlugs } from '@/server/public/destinations';
import { listPublicFaqs } from '@/server/public/faqs';

const t = getDictionary('en');

// "Next departure" depends on today's date in Nepal: rebuild at most hourly.
// Admin changes revalidate the page at once (src/app/admin/(panel)/destinations/actions.ts).
export const revalidate = 3600;

export async function generateStaticParams() {
  return (await publishedDestinationSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<'/destinations/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const d = await getPublicDestination(slug);
  if (!d) return { title: t.notFound.metaTitle };
  const photo = d.photo;
  return {
    title: d.seo.title || `${d.name} trek`,
    description: d.seo.description || d.summary || richTextToPlain(d.description).slice(0, 160),
    alternates: { canonical: `/destinations/${d.slug}` },
    openGraph: photo
      ? {
          images: [
            {
              url: photo.src.src,
              width: photo.src.width,
              height: photo.src.height,
              alt: photo.alt,
            },
          ],
        }
      : undefined,
  };
}

export default async function DestinationPage({ params }: PageProps<'/destinations/[slug]'>) {
  const { slug } = await params;
  const [d, faqs] = await Promise.all([
    getPublicDestination(slug),
    listPublicFaqs({ scope: 'destination', slug }, { quiet: true }),
  ]);
  if (!d) notFound();
  return <DestinationView d={d} t={t} mapTileUrl={env.mapTileUrl} faqs={faqs} />;
}
