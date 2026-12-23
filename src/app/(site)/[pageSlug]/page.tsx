import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { RichText } from '@/components/content/RichText';
import { PageHeader } from '@/components/layout/PageHeader';
import { getDictionary } from '@/i18n';
import { richTextToPlain } from '@/lib/rich-text';
import { getPublicPage, publishedSlugs } from '@/server/public/pages';

const t = getDictionary('en');

// Pages built at build time; publishing or editing one revalidates it (src/server/admin/pages.ts).
export async function generateStaticParams() {
  return (await publishedSlugs()).pages.map((pageSlug) => ({ pageSlug }));
}

export async function generateMetadata({ params }: PageProps<'/[pageSlug]'>): Promise<Metadata> {
  const p = await getPublicPage((await params).pageSlug);
  if (!p) return { title: t.notFound.metaTitle };
  return {
    title: p.seo.title ?? p.title,
    description: p.seo.description ?? (p.summary || richTextToPlain(p.body).slice(0, 160)),
    alternates: { canonical: `/${p.slug}` },
  };
}

export default async function ContentPage({ params }: PageProps<'/[pageSlug]'>) {
  const p = await getPublicPage((await params).pageSlug);
  if (!p) notFound();
  return (
    <>
      <PageHeader
        title={p.title}
        lead={p.summary ? <p>{p.summary}</p> : undefined}
        breadcrumbs={{
          label: t.breadcrumbs.label,
          items: [{ label: t.breadcrumbs.home, href: '/' }, { label: p.title }],
        }}
      />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <RichText text={p.body} className="max-w-prose" />
      </div>
    </>
  );
}
