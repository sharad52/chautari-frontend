import Link from 'next/link';
import { DestinationCard } from '@/components/destinations/DestinationCard';
import { RegionList } from '@/components/destinations/RegionList';
import { GuidesCta } from '@/components/home/GuidesCta';
import { Hero } from '@/components/home/Hero';
import { HowItWorks } from '@/components/home/HowItWorks';
import { ValueProps } from '@/components/home/ValueProps';
import { PhotoCredits } from '@/components/ui/PhotoCredits';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { featuredDestinations, homeRegions, popularSearches } from '@/content/home';
import { photos } from '@/content/photos';
import { getDictionary } from '@/i18n';

// Featured destinations and regions come from src/content/home.ts for now.
// In phase 2 they move behind getApi() (see the note in that file).
export default function HomePage() {
  const t = getDictionary('en');

  const credits = [
    { label: t.home.hero.eyebrow, credit: photos.hero.credit },
    ...featuredDestinations.map((d) => ({ label: d.name, credit: d.photo.credit })),
  ];

  return (
    <>
      <Hero t={t} photo={photos.hero} popularSearches={popularSearches} />
      <ValueProps t={t} />

      <section
        aria-labelledby="popular-title"
        className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
      >
        <SectionHeader
          id="popular-title"
          title={t.home.popular.title}
          lead={t.home.popular.lead}
          action={
            <Link
              href="/destinations"
              className="inline-flex min-h-11 items-center gap-1 rounded-control font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
            >
              {t.home.popular.seeAll}
              <span aria-hidden="true">→</span>
            </Link>
          }
        />
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featuredDestinations.map((d) => (
            <li key={d.slug}>
              <DestinationCard destination={d} t={t} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="regions-title" className="border-y border-stone-200 bg-stone-100">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <SectionHeader
            id="regions-title"
            title={t.home.regions.title}
            lead={t.home.regions.lead}
          />
          <RegionList regions={homeRegions} className="mt-8" />
        </div>
      </section>

      <HowItWorks t={t} />
      <GuidesCta t={t} />

      <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
        <PhotoCredits
          title={t.photo.creditsTitle}
          intro={t.photo.creditsIntro}
          sourceLabel={t.photo.source}
          items={credits}
        />
      </div>
    </>
  );
}
