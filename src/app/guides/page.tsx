import type { Metadata } from 'next';
import Link from 'next/link';
import { GuideCard } from '@/components/guides/GuideCard';
import { GuideFilters } from '@/components/guides/GuideFilters';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';
import { languageName } from '@/lib/format';
import { countGuideFilters, parseGuideFilters, toGuideQuery } from '@/lib/validation/guide-filters';

const t = getDictionary('en');

export const metadata: Metadata = {
  title: t.guides.metaTitle,
  description: t.guides.metaDescription,
  alternates: { canonical: '/guides' },
};

export default async function GuidesPage({ searchParams }: PageProps<'/guides'>) {
  const filters = parseGuideFilters(await searchParams);
  const api = getApi();
  const [guides, everyGuide, destinations] = await Promise.all([
    api.listGuides(toGuideQuery(filters)),
    api.listGuides(),
    api.listDestinations(),
  ]);
  // Offer only languages that some guide speaks, by English name.
  const languages = [...new Set(everyGuide.flatMap((g) => g.languages))].sort((a, b) =>
    languageName(a).localeCompare(languageName(b), 'en'),
  );
  const destinationOptions = [...destinations].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const active = countGuideFilters(filters);

  return (
    <>
      <PageHeader
        eyebrow={t.guides.eyebrow}
        title={t.guides.title}
        lead={t.guides.lead}
        breadcrumbs={{
          label: t.breadcrumbs.label,
          items: [{ label: t.breadcrumbs.home, href: '/' }, { label: t.guides.title }],
        }}
      />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="grid items-start gap-8 lg:grid-cols-[18rem_1fr] lg:gap-10">
          <GuideFilters
            t={t}
            filters={filters}
            destinations={destinationOptions}
            languages={languages}
            className="lg:sticky lg:top-24"
          />

          <section aria-labelledby="guide-results-title">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
              <h2 id="guide-results-title" className="text-lg font-semibold" aria-live="polite">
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
                  className="inline-flex min-h-11 items-center rounded-control font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                >
                  {t.guides.clearFilters}
                </Link>
              ) : null}
            </div>

            {guides.length === 0 ? (
              <EmptyState
                title={t.guides.emptyTitle}
                headingLevel={3}
                className="mt-6"
                actions={<ButtonLink href="/guides">{t.guides.clearFilters}</ButtonLink>}
              >
                <p>{t.guides.emptyBody}</p>
              </EmptyState>
            ) : (
              <ul className="mt-6 grid gap-6 md:grid-cols-2">
                {guides.map((g) => (
                  <li key={g.slug}>
                    <GuideCard guide={g} t={t} />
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
