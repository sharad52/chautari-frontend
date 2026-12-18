import Link from 'next/link';
import { DestinationCard } from '@/components/destinations/DestinationCard';
import { RegionList, type RegionTile } from '@/components/destinations/RegionList';
import { GuidesCta } from '@/components/home/GuidesCta';
import { Hero } from '@/components/home/Hero';
import { HowItWorks } from '@/components/home/HowItWorks';
import { ValueProps } from '@/components/home/ValueProps';
import { Icon } from '@/components/ui/Icon';
import { PhotoCredits } from '@/components/ui/PhotoCredits';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { popularSearches } from '@/content/home';
import { destinationPhoto, photos } from '@/content/photos';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';

export default async function HomePage() {
  const t = getDictionary('en');
  const api = getApi();
  const [popular, regions, packageSlugs, guideSlugs] = await Promise.all([
    api.listDestinations({ sort: 'popular' }),
    api.listRegions(),
    api.listPackageSlugs(),
    api.listGuideSlugs(),
  ]);
  const featured = popular.slice(0, 6);
  const regionName = new Map(regions.map((r) => [r.id, r.name]));
  const regionTiles: RegionTile[] = regions.map((r) => {
    const inRegion = popular.filter((d) => d.regionId === r.id);
    const first = inRegion[0];
    return { ...r, trekCount: inRegion.length, photo: first ? destinationPhoto(first.slug) : null };
  });

  const credits = [
    { label: t.home.hero.eyebrow, credit: photos.hero.credit },
    ...featured.flatMap((d) => {
      const p = destinationPhoto(d.slug);
      return p ? [{ label: d.name, credit: p.credit }] : [];
    }),
  ];

  return (
    <>
      <Hero
        t={t}
        photo={photos.hero}
        popularSearches={popularSearches}
        stats={[
          { value: popular.length, label: t.home.stats.destinations },
          { value: regions.length, label: t.home.stats.regions },
          { value: packageSlugs.length, label: t.home.stats.packages },
          { value: guideSlugs.length, label: t.home.stats.guides },
        ]}
      />
      <ValueProps t={t} />

      <section
        aria-labelledby="popular-title"
        className="mx-auto max-w-6xl px-4 pt-20 pb-16 sm:px-6 sm:pt-28 sm:pb-24"
      >
        <SectionHeader
          id="popular-title"
          eyebrow={t.home.popular.eyebrow}
          title={t.home.popular.title}
          lead={t.home.popular.lead}
          action={
            <Link
              href="/destinations"
              className="group inline-flex min-h-11 items-center gap-2 rounded-full px-1 font-semibold text-pipal-700 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
            >
              {t.home.popular.seeAll}
              <Icon
                name="arrowRight"
                className="size-5 motion-safe:transition-transform group-hover:translate-x-1"
              />
            </Link>
          }
        />
        <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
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
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <SectionHeader
            id="regions-title"
            eyebrow={t.home.regions.eyebrow}
            title={t.home.regions.title}
            lead={t.home.regions.lead}
          />
          <RegionList regions={regionTiles} treksLabel={t.home.regions.treks} className="mt-10" />
        </div>
      </section>

      <HowItWorks t={t} />
      <GuidesCta t={t} />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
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
