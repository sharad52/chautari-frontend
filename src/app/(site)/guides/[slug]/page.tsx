import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { RichText } from '@/components/content/RichText';
import { DestinationCard } from '@/components/destinations/DestinationCard';
import { GuideAvatar } from '@/components/guides/GuideAvatar';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PackageCard } from '@/components/packages/PackageCard';
import { HimalayaMotif } from '@/components/ui/HimalayaMotif';
import { Icon } from '@/components/ui/Icon';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { getDictionary } from '@/i18n';
import { languageName } from '@/lib/format';
import { getPublicGuide, publishedGuideSlugs } from '@/server/public/guides';

const t = getDictionary('en');

// Packages show their next departure, which depends on today's date in Nepal.
// Admin changes revalidate the page at once (src/server/admin/guides.ts).
export const revalidate = 3600;

export async function generateStaticParams() {
  return (await publishedGuideSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<'/guides/[slug]'>): Promise<Metadata> {
  const g = await getPublicGuide((await params).slug);
  if (!g) return { title: t.notFound.metaTitle };
  return {
    title: g.name,
    description: t.guide.metaDescription(
      g.name,
      g.destinations.map((d) => d.destination.name).join(', '),
    ),
    alternates: { canonical: `/guides/${g.slug}` },
  };
}

export default async function GuidePage({ params }: PageProps<'/guides/[slug]'>) {
  const g = await getPublicGuide((await params).slug);
  if (!g) notFound();
  const l = t.guide;
  const availability =
    l.availability[g.availability] + (g.availabilityNote ? `. ${g.availabilityNote}` : '');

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
            <GuideAvatar
              name={g.name}
              photoUrl={g.photo?.src.src}
              size="lg"
              className="ring-pipal-800"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold tracking-[0.18em] text-marigold-400 uppercase">
                {l.eyebrow}
              </p>
              <h1 className="mt-2 font-display text-5xl font-semibold text-stone-50 sm:text-6xl">
                {g.name}
              </h1>
              {g.isSample ? <SampleDataBadge label={t.badges.sampleData} className="mt-3" /> : null}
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
            { icon: 'calendar' as const, label: l.facts.availability, value: availability },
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
        {g.bio ? (
          <section aria-labelledby="about-title" className="mt-12">
            <SectionHeader id="about-title" title={l.aboutTitle(g.name)} />
            <RichText text={g.bio} className="mt-4 max-w-prose" />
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
              {g.destinations.map(({ destination, regionName, photo }) => (
                <li key={destination.slug}>
                  <DestinationCard
                    destination={destination}
                    regionName={regionName}
                    photo={photo}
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
