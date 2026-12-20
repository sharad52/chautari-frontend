import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/PageHeader';
import { PackageCard } from '@/components/packages/PackageCard';
import { PackageFilters } from '@/components/packages/PackageFilters';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';
import {
  countPackageFilters,
  matchesLengthAndCurrency,
  parsePackageFilters,
} from '@/lib/validation/package-filters';

const t = getDictionary('en');

export const metadata: Metadata = {
  title: t.packages.metaTitle,
  description: t.packages.metaDescription,
  alternates: { canonical: '/packages' },
};

export default async function PackagesPage({ searchParams }: PageProps<'/packages'>) {
  const api = getApi();
  const [params, everyPackage, destinations] = await Promise.all([
    searchParams,
    api.listPackages(),
    api.listDestinations(),
  ]);
  const filters = parsePackageFilters(
    params,
    destinations.map((d) => d.slug),
  );
  const active = countPackageFilters(filters);
  const byId = new Map(destinations.map((d) => [d.id, d]));
  const packages = everyPackage.filter(
    (p) =>
      matchesLengthAndCurrency(p, filters) &&
      (!filters.destination || byId.get(p.destinationId)?.slug === filters.destination),
  );
  const destinationOptions = [...destinations].sort((a, b) => a.name.localeCompare(b.name, 'en'));

  return (
    <>
      <PageHeader
        title={t.packages.title}
        lead={t.packages.lead}
        breadcrumbs={{
          label: t.breadcrumbs.label,
          items: [{ label: t.breadcrumbs.home, href: '/' }, { label: t.packages.title }],
        }}
      />
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-12">
        <div className="grid items-start gap-6 lg:grid-cols-[18rem_1fr] lg:gap-10">
          <PackageFilters
            t={t}
            filters={filters}
            destinations={destinationOptions}
            className="lg:sticky lg:top-24"
          />

          <section aria-labelledby="package-results-title" className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-2">
              <h2
                id="package-results-title"
                className="flex min-h-11 flex-wrap items-center gap-x-1 text-lg font-semibold"
                aria-live="polite"
              >
                {t.packages.results(packages.length)}
                {active > 0 ? (
                  <span className="font-normal text-stone-700">
                    {' '}
                    · {t.packages.activeFilters(active)}
                  </span>
                ) : null}
              </h2>
              {active > 0 ? (
                <Link
                  href="/packages"
                  scroll={false}
                  className="inline-flex min-h-11 items-center rounded-control font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                >
                  {t.packages.clearFilters}
                </Link>
              ) : null}
            </div>

            {packages.length > 0 ? (
              <ul className="mt-6 grid gap-6">
                {packages.map((p) => {
                  const d = byId.get(p.destinationId);
                  return (
                    <li key={p.slug}>
                      <PackageCard
                        pkg={p}
                        t={t}
                        hasBooking
                        route={
                          d
                            ? {
                                name: d.name,
                                ends: t.destination.startEnd(d.startPoint, d.endPoint),
                              }
                            : undefined
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            ) : active > 0 ? (
              <EmptyState
                title={t.packages.emptyTitle}
                description={t.packages.emptyBody}
                headingLevel={3}
                className="mt-6"
                actions={<ButtonLink href="/packages" label={t.packages.clearFilters} />}
              />
            ) : (
              <EmptyState title={t.price.noPackages} headingLevel={3} className="mt-6" />
            )}
          </section>
        </div>
      </div>
    </>
  );
}
