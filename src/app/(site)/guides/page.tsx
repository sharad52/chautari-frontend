import type { Metadata } from 'next';
import Link from 'next/link';
import { GuideCard, type GuideTrips } from '@/components/guides/GuideCard';
import { GuideFilters } from '@/components/guides/GuideFilters';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';
import { languageName } from '@/lib/format';
import { countGuideFilters, parseGuideFilters, toGuideQuery } from '@/lib/validation/guide-filters';
import type { Guide } from '@/types/domain';

const t = getDictionary('en');

export const metadata: Metadata = {
  title: t.guides.metaTitle,
  description: t.guides.metaDescription,
  alternates: { canonical: '/guides' },
};

export default async function GuidesPage({ searchParams }: PageProps<'/guides'>) {
  const filters = parseGuideFilters(await searchParams);
  const api = getApi();
  const [guides, everyGuide, destinations, packages] = await Promise.all([
    api.listGuides(toGuideQuery(filters)),
    api.listGuides(),
    api.listDestinations(),
    api.listPackages(),
  ]);
  // Offer only languages that some guide speaks, by English name.
  const languages = [...new Set(everyGuide.flatMap((g) => g.languages))].sort((a, b) =>
    languageName(a).localeCompare(languageName(b), 'en'),
  );
  const destinationOptions = [...destinations].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  // The next trip each guide leads (packages come soonest first), to the chosen destination if any.
  const chosen = destinations.find((d) => d.slug === filters.destination);
  const tripsFor = (g: Guide): GuideTrips => {
    const led = packages.filter((p) => p.guideId === g.id);
    const toChosen = led.filter((p) => p.destinationId === chosen?.id);
    // Count and "next" come from the same trips, so the card never calls a later trip the next one.
    const trips = toChosen.some((p) => p.nextDeparture !== null) ? toChosen : led;
    return {
      routes: destinations.filter((d) => g.destinationIds.includes(d.id)).map((d) => d.name),
      next: trips.find((p) => p.nextDeparture !== null) ?? null,
      count: trips.length,
    };
  };
  const active = countGuideFilters(filters);

  return (
    <>
      <PageHeader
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
            destinations={destinationOptions}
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
                {t.guides.results(guides.length)}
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

            {guides.length === 0 ? (
              <EmptyState
                description={t.guides.emptyBody}
                title={t.guides.emptyTitle}
                headingLevel={3}
                className="mt-6"
                actions={<ButtonLink href="/guides" label={t.guides.clearFilters} />}
              />
            ) : (
              <ul className="mt-6 grid gap-6 md:grid-cols-2">
                {guides.map((g) => (
                  <li key={g.slug}>
                    <GuideCard guide={g} t={t} trips={tripsFor(g)} />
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
