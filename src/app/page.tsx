import Link from 'next/link';
import { DestinationCard } from '@/components/destinations/DestinationCard';
import { RegionList } from '@/components/destinations/RegionList';
import { GuidesCta } from '@/components/home/GuidesCta';
import { Hero } from '@/components/home/Hero';
import { HowItWorks } from '@/components/home/HowItWorks';
import { ValueProps } from '@/components/home/ValueProps';
import { PhotoCredits } from '@/components/ui/PhotoCredits';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { popularSearches } from '@/content/home';
import { destinationPhoto, photos } from '@/content/photos';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';

export default async function HomePage() {
  const t = getDictionary('en');
  const api = getApi();
  const [popular, regions] = await Promise.all([
    api.listDestinations({ sort: 'popular' }),
    api.listRegions(),
  ]);
  const featured = popular.slice(0, 6);
  const regionName = new Map(regions.map((r) => [r.id, r.name]));

  const credits = [
    { label: t.home.hero.eyebrow, credit: photos.hero.credit },
    ...featured.flatMap((d) => {
      const p = destinationPhoto(d.slug);
      return p ? [{ label: d.name, credit: p.credit }] : [];
    }),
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
          {featured.map((d) => (
            <li key={d.slug}>
              <DestinationCard
                destination={d}
                regionName={regionName.get(d.regionId) ?? ''}
                photo={destinationPhoto(d.slug)}
                t={t}
              />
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
          <RegionList regions={regions} className="mt-8" />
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
