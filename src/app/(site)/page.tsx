import Link from 'next/link';
import { DestinationCard } from '@/components/destinations/DestinationCard';
import { RegionList, type RegionTile } from '@/components/destinations/RegionList';
import { GuidesCta } from '@/components/home/GuidesCta';
import { Hero } from '@/components/home/Hero';
import { HowItWorks } from '@/components/home/HowItWorks';
import { ValueProps } from '@/components/home/ValueProps';
import { BookingBar } from '@/components/packages/BookingBar';
import { PackageCard } from '@/components/packages/PackageCard';
import { PriceTag } from '@/components/packages/PriceTag';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { swipeItemStyles, swipeRowStyles } from '@/components/ui/cardStyles';
import { Icon } from '@/components/ui/Icon';
import { PhotoCredits } from '@/components/ui/PhotoCredits';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { popularSearches } from '@/content/home';
import { destinationPhoto, photos } from '@/content/photos';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';
import { cn } from '@/lib/cn';

// "Next departures" depends on today's date in Nepal: rebuild at most hourly.
export const revalidate = 3600;

function SeeAll({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-2 rounded-control font-semibold text-pipal-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
    >
      {label}
      <Icon name="arrowRight" className="size-5" />
    </Link>
  );
}

export default async function HomePage() {
  const t = getDictionary('en');
  const h = t.home;
  const api = getApi();
  const [popular, regions, packages, guides] = await Promise.all([
    api.listDestinations({ sort: 'popular' }),
    api.listRegions(),
    api.listPackages(),
    api.listGuides(),
  ]);
  const featured = popular.slice(0, 6);
  const nextTrips = packages.filter((p) => p.nextDeparture !== null).slice(0, 3);
  const nextTrip = nextTrips[0];
  const regionName = new Map(regions.map((r) => [r.id, r.name]));
  const regionTiles: RegionTile[] = regions.map((r) => {
    const inRegion = popular.filter((d) => d.regionId === r.id);
    const first = inRegion[0];
    return { ...r, trekCount: inRegion.length, photo: first ? destinationPhoto(first.slug) : null };
  });

  const credits = [
    { label: h.hero.eyebrow, credit: photos.hero.credit },
    ...featured.flatMap((d) => {
      const p = destinationPhoto(d.slug);
      return p ? [{ label: d.name, credit: p.credit }] : [];
    }),
  ];
  // Real counts from the data, so the numbers never overstate.
  const jumps = [
    { id: 'routes', label: h.jump.routes(popular.length) },
    { id: 'guides', label: h.jump.guides(guides.length) },
    { id: 'packages', label: h.jump.packages(packages.length) },
    { id: 'how-to-book', label: h.jump.steps },
  ];

  return (
    <>
      {/* This box ends where the packages begin, and the booking bar with it. */}
      <div>
        <Hero t={t} photo={photos.hero} popularSearches={popularSearches} />

        <nav aria-label={h.jump.label} className="border-b border-stone-200 bg-stone-25">
          <ul className="mx-auto grid max-w-6xl grid-cols-4 px-2 py-1 sm:flex sm:gap-2 sm:px-3">
            {jumps.map((j) => (
              <li key={j.id}>
                <a
                  href={`#${j.id}`}
                  className="flex min-h-11 items-center justify-center rounded-full px-1 text-center text-sm leading-tight font-semibold text-pipal-700 hover:bg-pipal-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marigold-600 sm:px-4 sm:text-base motion-safe:transition-colors"
                >
                  {j.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <section
          id="routes"
          aria-labelledby="routes-title"
          className="mx-auto max-w-6xl -scroll-mt-4 px-4 py-12 sm:px-6 sm:py-section lg:py-section-lg"
        >
          <SectionHeader
            id="routes-title"
            title={h.popular.title}
            lead={h.popular.lead}
            action={<SeeAll href="/destinations" label={h.popular.seeAll} />}
          />
          <ul className={cn(swipeRowStyles, 'mt-6 sm:mt-8 lg:grid-cols-3')}>
            {featured.map((d) => (
              <li key={d.slug} className={swipeItemStyles}>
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

        <GuidesCta t={t} id="guides" guides={guides.slice(0, 3)} />

        {nextTrip ? (
          <BookingBar
            label={h.bar.label}
            // The next trip's own price: packages use two currencies, so there is no "cheapest".
            price={
              <PriceTag
                price={nextTrip.pricePerPerson}
                prefix={h.bar.prefix}
                suffix={t.price.perPerson}
                emptyLabel={t.price.noPackages}
                tone="plain"
              />
            }
          >
            <ButtonLink href="#packages" label={h.bar.book} className="shrink-0" />
          </BookingBar>
        ) : null}
      </div>

      <section
        id="packages"
        aria-labelledby="packages-title"
        className="-scroll-mt-4 border-b border-stone-200 bg-stone-100 py-12 sm:py-section lg:py-section-lg"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeader
            id="packages-title"
            title={h.packages.title}
            lead={h.packages.lead}
            action={<SeeAll href="/packages" label={h.packages.seeAll} />}
          />
          {nextTrips.length > 0 ? (
            <ul className="mt-6 grid gap-5 sm:mt-8">
              {nextTrips.map((p) => (
                <li key={p.slug}>
                  <PackageCard pkg={p} t={t} hasBooking />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-stone-700">{t.destination.packages.noDeparture}</p>
          )}
        </div>
      </section>

      <HowItWorks t={t} id="how-to-book" />

      <section aria-labelledby="regions-title" className="border-y border-stone-200 bg-stone-100">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-section lg:py-section-lg">
          <SectionHeader id="regions-title" title={h.regions.title} lead={h.regions.lead} />
          <RegionList regions={regionTiles} treksLabel={h.regions.treks} className="mt-6 sm:mt-8" />
        </div>
      </section>

      <ValueProps t={t} />

      <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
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
