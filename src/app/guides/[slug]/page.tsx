import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DestinationCard } from '@/components/destinations/DestinationCard';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PackageCard } from '@/components/packages/PackageCard';
import { GuideAvatar } from '@/components/guides/GuideAvatar';
import { HimalayaMotif } from '@/components/ui/HimalayaMotif';
import { Icon } from '@/components/ui/Icon';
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
    <>
      <header className="relative isolate overflow-hidden bg-pipal-900 text-stone-50">
        <HimalayaMotif className="absolute -right-16 -bottom-24 -z-10 size-[26rem] text-pipal-800" />
        <div className="mx-auto max-w-6xl px-4 pt-4 pb-28 sm:px-6 sm:pb-32">
          <Breadcrumbs
            inverse
            label={t.breadcrumbs.label}
            items={[
              { label: t.breadcrumbs.home, href: '/' },
              { label: t.guides.title, href: '/guides' },
              { label: g.name },
            ]}
          />
          <div className="mt-10 flex flex-wrap items-center gap-8">
            <GuideAvatar name={g.name} size="lg" className="ring-pipal-800" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold tracking-[0.18em] text-marigold-400 uppercase">
                {l.eyebrow}
              </p>
              <h1 className="mt-2 font-display text-5xl font-semibold text-stone-50 sm:text-6xl">
                {g.name}
              </h1>
              {g.isSample ? <SampleDataBadge label={t.badges.sampleData} className="mt-3" /> : null}
              <p className="mt-4 max-w-2xl text-lg text-pipal-100">{g.bio}</p>
            </div>
          </div>
        </div>
      </header>

      <section
        aria-label={l.facts.label}
        className="relative z-10 mx-auto -mt-16 max-w-6xl px-4 sm:px-6"
      >
        <dl className="grid gap-px overflow-hidden rounded-panel border border-stone-200 bg-stone-200 shadow-lift sm:grid-cols-3">
          {[
            {
              icon: 'compass' as const,
              label: l.facts.experience,
              value: t.destination.guides.experience(g.yearsExperience),
            },
            {
              icon: 'languages' as const,
              label: l.facts.languages,
              value: g.languages.map(languageName).join(', '),
            },
            {
              icon: 'users' as const,
              label: l.facts.agency,
              value: g.agency ? `${g.agency.name}, ${g.agency.basedIn}` : l.facts.independent,
            },
          ].map((f) => (
            <div key={f.label} className="flex gap-3 bg-stone-25 p-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-pipal-100 text-pipal-700">
                <Icon name={f.icon} className="size-5" />
              </span>
              <div className="min-w-0">
                <dt className="text-sm text-stone-700">{f.label}</dt>
                <dd className="mt-0.5 font-semibold">{f.value}</dd>
              </div>
            </div>
          ))}
        </dl>
        {g.isSample ? <p className="mt-3 text-sm text-stone-700">{l.sampleNote}</p> : null}
      </section>

      <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        {g.agency ? (
          <section
            aria-labelledby="agency-title"
            className="mt-12 rounded-card border border-stone-200 bg-stone-25 p-6 shadow-soft"
          >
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
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
    </>
  );
}
