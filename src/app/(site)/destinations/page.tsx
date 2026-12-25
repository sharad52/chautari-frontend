import type { Metadata } from 'next';
import Link from 'next/link';
import { DestinationCard } from '@/components/destinations/DestinationCard';
import { DestinationFilters } from '@/components/destinations/DestinationFilters';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDictionary } from '@/i18n';
import { countActiveFilters, parseDestinationFilters } from '@/lib/validation/destination-filters';
import { listPublicDestinations } from '@/server/public/destinations';
import { getSiteSettings } from '@/server/public/settings';

const t = getDictionary('en');

export const metadata: Metadata = {
  title: t.destinations.metaTitle,
  description: t.destinations.metaDescription,
  // Filtered URLs all point search engines at the one list.
  alternates: { canonical: '/destinations' },
};

export default async function DestinationsPage({ searchParams }: PageProps<'/destinations'>) {
  const filters = parseDestinationFilters(await searchParams);
  const [{ items: destinations, regions }, settings] = await Promise.all([
    listPublicDestinations(filters),
    getSiteSettings(),
  ]);
  const active = countActiveFilters(filters);

  return (
    <>
      <PageHeader
        video={settings.pageVideos.destinations}
        title={t.destinations.title}
        lead={t.destinations.lead}
        breadcrumbs={{
          label: t.breadcrumbs.label,
          items: [{ label: t.breadcrumbs.home, href: '/' }, { label: t.destinations.title }],
        }}
      />
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-12">
        <div className="grid items-start gap-6 lg:grid-cols-[18rem_1fr] lg:gap-10">
          <DestinationFilters
            t={t}
            filters={filters}
            regions={regions}
            className="lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto"
          />

          <section aria-labelledby="results-title">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-2">
              <h2
                id="results-title"
                className="flex min-h-11 flex-wrap items-center gap-x-1 text-lg font-semibold"
                aria-live="polite"
              >
                {t.destinations.results(destinations.length)}
                {active > 0 ? (
                  <span className="font-normal text-stone-700">
                    {' '}
                    · {t.destinations.activeFilters(active)}
                  </span>
                ) : null}
              </h2>
              {active > 0 ? (
                <Link
                  href="/destinations"
                  scroll={false}
                  className="inline-flex min-h-11 items-center rounded-control font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                >
                  {t.destinations.clearFilters}
                </Link>
              ) : null}
            </div>

            {destinations.length === 0 ? (
              <EmptyState
                description={t.destinations.emptyBody}
                title={t.destinations.emptyTitle}
                headingLevel={3}
                className="mt-6"
                actions={<ButtonLink href="/destinations" label={t.destinations.clearFilters} />}
              />
            ) : (
              <ul className="mt-6 grid gap-6 sm:grid-cols-2">
                {destinations.map(({ destination: d, regionName, photo, trip }) => (
                  <li key={d.slug}>
                    <DestinationCard
                      destination={d}
                      regionName={regionName}
                      photo={photo}
                      trip={trip}
                      t={t}
                    />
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
