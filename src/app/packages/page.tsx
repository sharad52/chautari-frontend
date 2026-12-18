import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/PageHeader';
import { PackageCard } from '@/components/packages/PackageCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';

const t = getDictionary('en');

// The next departure depends on today's date in Nepal: rebuild at most hourly.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: t.packages.metaTitle,
  description: t.packages.metaDescription,
  alternates: { canonical: '/packages' },
};

export default async function PackagesPage() {
  const packages = await getApi().listPackages();
  return (
    <>
      <PageHeader
        eyebrow={t.packages.eyebrow}
        title={t.packages.title}
        lead={t.packages.lead}
        breadcrumbs={{
          label: t.breadcrumbs.label,
          items: [{ label: t.breadcrumbs.home, href: '/' }, { label: t.packages.title }],
        }}
      />
      <section
        aria-labelledby="package-results-title"
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14"
      >
        <h2
          id="package-results-title"
          className="border-b border-stone-200 pb-3 text-lg font-semibold"
        >
          {t.packages.results(packages.length)}
        </h2>
        {packages.length === 0 ? (
          <EmptyState title={t.price.noPackages} headingLevel={3} className="mt-6" />
        ) : (
          <ul className="mt-6 grid gap-5">
            {packages.map((p) => (
              <li key={p.slug}>
                <PackageCard pkg={p} t={t} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
