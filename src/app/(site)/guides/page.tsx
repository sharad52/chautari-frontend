import type { Metadata } from 'next';
import Link from 'next/link';
import { GuideCard } from '@/components/guides/GuideCard';
import { GuideFilters } from '@/components/guides/GuideFilters';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDictionary } from '@/i18n';
import { countGuideFilters, parseGuideFilters } from '@/lib/validation/guide-filters';
import { listPublicGuides } from '@/server/public/guides';
import { getSiteSettings } from '@/server/public/settings';

const t = getDictionary('en');

export const metadata: Metadata = {
  title: t.guides.metaTitle,
  description: t.guides.metaDescription,
  alternates: { canonical: '/guides' },
};

export default async function GuidesPage({ searchParams }: PageProps<'/guides'>) {
  const filters = parseGuideFilters(await searchParams);
  const [{ items, destinations, languages }, settings] = await Promise.all([
    listPublicGuides(filters),
    getSiteSettings(),
  ]);
  const active = countGuideFilters(filters);

  return (
    <>
      <PageHeader
        video={settings.pageVideos.guides}
        title={t.guides.title}
        lead={t.guides.lead}
        breadcrumbs={{
          label: t.breadcrumbs.label,
          items: [{ label: t.breadcrumbs.home, href: '/' }, { label: t.guides.title }],
        }}
      />
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-12">
        <div className="grid items-start gap-6 lg:grid-cols-[18rem_1fr] lg:gap-10">
          <GuideFilters
            t={t}
            filters={filters}
            destinations={destinations}
            languages={languages}
            className="lg:sticky lg:top-24"
          />

          <section aria-labelledby="guide-results-title">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-2">
              <h2
                id="guide-results-title"
                className="flex min-h-11 flex-wrap items-center gap-x-1 text-lg font-semibold"
                aria-live="polite"
              >
                {t.guides.results(items.length)}
                {active > 0 ? (
                  <span className="font-normal text-stone-700">
                    {' '}
                    · {t.guides.activeFilters(active)}
                  </span>
                ) : null}
              </h2>
              {active > 0 ? (
                <Link
                  href="/guides"
                  scroll={false}
                  className="inline-flex min-h-11 items-center rounded-control font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                >
                  {t.guides.clearFilters}
                </Link>
              ) : null}
            </div>

            {items.length === 0 ? (
              <EmptyState
                description={t.guides.emptyBody}
                title={t.guides.emptyTitle}
                headingLevel={3}
                className="mt-6"
                actions={<ButtonLink href="/guides" label={t.guides.clearFilters} />}
              />
            ) : (
              <ul className="mt-6 grid gap-6 md:grid-cols-2">
                {items.map(({ guide, trips }) => (
                  <li key={guide.slug}>
                    <GuideCard guide={guide} t={t} trips={trips} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
