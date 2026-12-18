import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DestinationCard } from '@/components/destinations/DestinationCard';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PackageCard } from '@/components/packages/PackageCard';
import { ChautariMotif } from '@/components/ui/ChautariMotif';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { destinationPhoto } from '@/content/photos';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';
import { languageName } from '@/lib/format';

const t = getDictionary('en');

// Packages show their next departure, which depends on today's date in Nepal.
export const revalidate = 3600;

export async function generateStaticParams() {
  const slugs = await getApi().listGuideSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<'/guides/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const g = await getApi().getGuide(slug);
  if (!g) return { title: t.notFound.metaTitle };
  return {
    title: g.name,
    description: t.guide.metaDescription(g.name, g.destinations.map((d) => d.name).join(', ')),
    alternates: { canonical: `/guides/${g.slug}` },
  };
}

export default async function GuidePage({ params }: PageProps<'/guides/[slug]'>) {
  const { slug } = await params;
  const api = getApi();
  const [g, regions] = await Promise.all([api.getGuide(slug), api.listRegions()]);
  if (!g) notFound();
  const regionName = new Map(regions.map((r) => [r.id, r.name]));
  const l = t.guide;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Breadcrumbs
        label={t.breadcrumbs.label}
        items={[
          { label: t.breadcrumbs.home, href: '/' },
          { label: t.guides.title, href: '/guides' },
          { label: g.name },
        ]}
      />

      <header className="mt-6 flex flex-wrap items-start gap-6">
        <span className="flex size-24 shrink-0 items-center justify-center rounded-full bg-pipal-100 text-pipal-700">
          <ChautariMotif className="size-14" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl font-semibold">{g.name}</h1>
          {g.isSample ? <SampleDataBadge label={t.badges.sampleData} className="mt-2" /> : null}
          <p className="mt-3 max-w-prose text-lg text-stone-700">{g.bio}</p>
        </div>
      </header>

      <section aria-label={l.facts.label} className="mt-8">
        <dl className="grid gap-x-6 gap-y-4 rounded-card border border-stone-200 bg-stone-100 p-4 sm:grid-cols-3 sm:p-6">
          <div>
            <dt className="text-sm text-stone-700">{l.facts.experience}</dt>
            <dd className="mt-0.5 text-lg font-semibold">
              {t.destination.guides.experience(g.yearsExperience)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-stone-700">{l.facts.languages}</dt>
            <dd className="mt-0.5 text-lg font-semibold">
              {g.languages.map(languageName).join(', ')}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-stone-700">{l.facts.agency}</dt>
            <dd className="mt-0.5 text-lg font-semibold">
              {g.agency ? `${g.agency.name}, ${g.agency.basedIn}` : l.facts.independent}
            </dd>
          </div>
        </dl>
        {g.isSample ? <p className="mt-3 text-sm text-stone-700">{l.sampleNote}</p> : null}
      </section>

      {g.agency ? (
        <section aria-labelledby="agency-title" className="mt-10">
          <h2 id="agency-title" className="font-display text-2xl font-semibold">
            {l.agencyTitle}
          </h2>
          <p className="mt-3 flex flex-wrap items-center gap-2 font-semibold">
            {g.agency.name}
            {g.agency.isSample ? <SampleDataBadge label={t.badges.sampleData} /> : null}
          </p>
          <p className="mt-2 max-w-prose text-stone-700">{g.agency.about}</p>
        </section>
      ) : null}

      <section aria-labelledby="packages-title" className="mt-10 border-t border-stone-200 pt-10">
        <SectionHeader id="packages-title" title={l.packagesTitle} lead={l.packagesLead} />
        {g.packages.length === 0 ? (
          <p className="mt-6 text-stone-700">{l.noPackages}</p>
        ) : (
          <ul className="mt-6 grid gap-4">
            {g.packages.map((p) => (
              <li key={p.slug}>
                <PackageCard pkg={p} t={t} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {g.destinations.length > 0 ? (
        <section aria-labelledby="where-title" className="mt-10 border-t border-stone-200 pt-10">
          <SectionHeader id="where-title" title={l.destinationsTitle} />
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {g.destinations.map((d) => (
              <li key={d.slug}>
                <DestinationCard
                  destination={d}
                  regionName={regionName.get(d.regionId) ?? ''}
                  photo={destinationPhoto(d.slug)}
                  t={t}
                  headingLevel={3}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
