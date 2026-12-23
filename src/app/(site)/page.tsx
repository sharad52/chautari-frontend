import Link from 'next/link';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { DestinationCard } from '@/components/destinations/DestinationCard';
import { RegionList } from '@/components/destinations/RegionList';
import { FaqList } from '@/components/faqs/FaqList';
import { GuidesCta } from '@/components/home/GuidesCta';
import { Hero } from '@/components/home/Hero';
import { HowItWorks } from '@/components/home/HowItWorks';
import { Testimonials } from '@/components/home/Testimonials';
import { ValueProps } from '@/components/home/ValueProps';
import { BookingBar } from '@/components/packages/BookingBar';
import { PackageCard } from '@/components/packages/PackageCard';
import { PriceTag } from '@/components/packages/PriceTag';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { swipeItemStyles, swipeRowStyles } from '@/components/ui/cardStyles';
import { Icon } from '@/components/ui/Icon';
import { PhotoCredits } from '@/components/ui/PhotoCredits';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { getDictionary, type Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { getHomePage, type HomeSection } from '@/server/public/home';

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

/** One section as the owner set it up. The hero is drawn by the page itself. */
function Section({ s, t }: { s: HomeSection; t: Dictionary }): ReactNode {
  const h = t.home;
  switch (s.type) {
    case 'hero':
      return null;
    case 'popularDestinations':
      return (
        <section
          id="routes"
          aria-labelledby="routes-title"
          className="mx-auto max-w-6xl -scroll-mt-4 px-4 py-12 sm:px-6 sm:py-section lg:py-section-lg"
        >
          <SectionHeader
            id="routes-title"
            title={s.title}
            lead={s.lead}
            action={<SeeAll href="/destinations" label={h.popular.seeAll} />}
          />
          <ul className={cn(swipeRowStyles, 'mt-6 sm:mt-8 lg:grid-cols-3')}>
            {s.destinations.map((d) => (
              <li key={d.destination.slug} className={swipeItemStyles}>
                <DestinationCard
                  destination={d.destination}
                  regionName={d.regionName}
                  photo={d.photo}
                  t={t}
                />
              </li>
            ))}
          </ul>
        </section>
      );
    case 'guidesCta':
      return (
        <GuidesCta
          t={t}
          id="guides"
          title={s.title}
          body={s.body}
          points={s.points}
          ctaLabel={s.ctaLabel}
          guides={s.guides}
        />
      );
    case 'nextDepartures':
      return (
        <section
          id="packages"
          aria-labelledby="packages-title"
          className="-scroll-mt-4 border-b border-stone-200 bg-stone-100 py-12 sm:py-section lg:py-section-lg"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeader
              id="packages-title"
              title={s.title}
              lead={s.lead}
              action={<SeeAll href="/packages" label={h.packages.seeAll} />}
            />
            <ul className="mt-6 grid gap-5 sm:mt-8">
              {s.packages.map((p) => (
                <li key={p.slug}>
                  <PackageCard pkg={p} t={t} hasBooking />
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    case 'howItWorks':
      return <HowItWorks id="how-to-book" title={s.title} steps={s.steps} />;
    case 'regions':
      return (
        <section aria-labelledby="regions-title" className="border-y border-stone-200 bg-stone-100">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-section lg:py-section-lg">
            <SectionHeader id="regions-title" title={s.title} lead={s.lead} />
            <RegionList regions={s.tiles} treksLabel={h.regions.treks} className="mt-6 sm:mt-8" />
          </div>
        </section>
      );
    case 'valueProps':
      return <ValueProps title={s.title} items={s.items} />;
    case 'testimonials':
      return <Testimonials t={t} title={s.title} items={s.items} />;
    case 'faq':
      return (
        <section
          aria-labelledby="home-faq-title"
          className="border-t border-stone-200 py-12 sm:py-section"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeader
              id="home-faq-title"
              title={s.title}
              action={<SeeAll href="/faqs" label={t.faqs.seeAll} />}
            />
            <FaqList faqs={s.items} className="mt-6 max-w-3xl" />
          </div>
        </section>
      );
  }
}

export default async function HomePage() {
  // Sections, prices and the next departures come from the server API on each request.
  await connection();
  const t = getDictionary('en');
  const h = t.home;
  const { sections, counts } = await getHomePage();
  const hero = sections.find((s) => s.type === 'hero');
  const rest = sections.filter((s) => s.type !== 'hero');
  const has = (type: HomeSection['type']) => rest.some((s) => s.type === type);

  // Real counts from the data, so the numbers never overstate; only sections on the page.
  const jumps = [
    has('popularDestinations') && { id: 'routes', label: h.jump.routes(counts.destinations) },
    has('guidesCta') && { id: 'guides', label: h.jump.guides(counts.guides) },
    has('nextDepartures') && { id: 'packages', label: h.jump.packages(counts.packages) },
    has('howItWorks') && { id: 'how-to-book', label: h.jump.steps },
  ].filter((j): j is { id: string; label: string } => Boolean(j));

  // The booking bar stays in view until the next departures begin.
  const departures = rest.findIndex((s) => s.type === 'nextDepartures');
  const split = departures === -1 ? rest.length : departures;
  const nextTrip = rest.flatMap((s) => (s.type === 'nextDepartures' ? s.packages : []))[0];

  const credits = [
    ...(hero?.photo?.credit
      ? [{ label: hero.eyebrow || hero.title, credit: hero.photo.credit }]
      : []),
    ...rest.flatMap((s) =>
      s.type === 'popularDestinations'
        ? s.destinations.flatMap((d) =>
            d.photo?.credit ? [{ label: d.destination.name, credit: d.photo.credit }] : [],
          )
        : [],
    ),
  ];

  return (
    <>
      <div>
        {hero ? (
          <Hero
            t={t}
            eyebrow={hero.eyebrow}
            title={hero.title}
            lead={hero.lead}
            searchPlaceholder={hero.searchPlaceholder}
            photo={hero.photo}
            popularSearches={hero.popularSearches}
          />
        ) : null}

        {jumps.length > 1 ? (
          <nav aria-label={h.jump.label} className="border-b border-stone-200 bg-stone-25">
            <ul
              className={cn(
                'mx-auto grid max-w-6xl px-2 py-1 sm:flex sm:gap-2 sm:px-3',
                jumps.length === 4
                  ? 'grid-cols-4'
                  : jumps.length === 3
                    ? 'grid-cols-3'
                    : 'grid-cols-2',
              )}
            >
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
        ) : null}

        {rest.slice(0, split).map((s) => (
          <Section key={s.type} s={s} t={t} />
        ))}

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

      {rest.slice(split).map((s) => (
        <Section key={s.type} s={s} t={t} />
      ))}

      {credits.length > 0 ? (
        <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
          <PhotoCredits
            title={t.photo.creditsTitle}
            intro={t.photo.creditsIntro}
            sourceLabel={t.photo.source}
            items={credits}
          />
        </div>
      ) : null}
    </>
  );
}
