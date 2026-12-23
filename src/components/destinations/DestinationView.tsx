import Link from 'next/link';
import type { ReactNode } from 'react';
import { RichText } from '@/components/content/RichText';
import { DifficultyMeter } from '@/components/destinations/DifficultyMeter';
import { RouteDayList } from '@/components/destinations/RouteDayList';
import { GuideCard } from '@/components/guides/GuideCard';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { FactsPanel, type Fact } from '@/components/layout/FactsPanel';
import { PhotoHeader } from '@/components/layout/PhotoHeader';
import { FaqList } from '@/components/faqs/FaqList';
import { SectionNav } from '@/components/layout/SectionNav';
import { RouteMapLazy } from '@/components/map/RouteMapLazy';
import { BookingBar } from '@/components/packages/BookingBar';
import { PackageCard } from '@/components/packages/PackageCard';
import { PriceTag } from '@/components/packages/PriceTag';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import type { DestinationPageDto } from '@/server/public/destinations';
import type { FaqDto } from '@/server/public/faqs';

export type DestinationViewProps = {
  d: DestinationPageDto;
  t: Dictionary;
  mapTileUrl: string;
  /** Shown above the photo, for example the admin preview's notice. */
  notice?: ReactNode;
  /** Published FAQs for this destination; the section is hidden when there are none. */
  faqs?: FaqDto[];
};

/**
 * A destination's page body: photo header, facts, overview, route, guides and
 * packages. Used by the public page and by the admin preview, so a draft
 * looks exactly as it will when published.
 */
export function DestinationView({ d, t, mapTileUrl, notice, faqs = [] }: DestinationViewProps) {
  const l = t.destination;
  const sections = [
    { id: 'overview', label: l.sections.overview },
    { id: 'route', label: l.sections.route },
    { id: 'guides', label: l.sections.guides },
    { id: 'packages', label: l.sections.packages },
    ...(faqs.length > 0 ? [{ id: 'faqs', label: t.faqs.sectionTitle }] : []),
  ];
  const third = 'sm:col-span-2 lg:col-span-1';
  const half = 'sm:col-span-3 lg:col-span-1';
  const facts: Fact[] = [
    {
      icon: 'calendar',
      label: l.facts.days,
      value: t.units.days(d.typicalDays.min, d.typicalDays.max),
      className: third,
    },
    {
      icon: 'mountain',
      label: l.facts.maxAltitude,
      value: t.units.meters(formatNumber(d.maxAltitudeM)),
      className: third,
    },
    {
      icon: 'route',
      label: l.facts.difficulty,
      value: <DifficultyMeter level={d.difficulty} label={t.difficulty[d.difficulty]} />,
      className: third,
    },
    {
      icon: 'sun',
      label: l.facts.seasons,
      value: d.bestSeasons.map((s) => t.seasons[s]).join(', '),
      className: half,
    },
    {
      icon: 'pin',
      label: l.facts.startEnd,
      value: l.startEnd(d.startPoint, d.endPoint),
      className: cn('col-span-2', half),
    },
  ];

  const price = (size: 'sm' | 'lg') => (
    <PriceTag
      price={d.fromPrice}
      prefix={t.price.from}
      suffix={t.price.perPerson}
      emptyLabel={t.price.noPackages}
      tone="plain"
      size={size}
    />
  );
  const hasPackages = d.packages.length > 0;

  return (
    <>
      {notice}
      {/* Phones and tablets: this box ends where the packages begin, so the booking bar
          at its end stays in view until then. Desktop has the side card instead. */}
      <div className="flex flex-col lg:contents">
        <PhotoHeader
          photo={d.photo}
          t={t}
          breadcrumbs={
            <Breadcrumbs
              inverse
              // Phones: one line, without the page's own name (the h1 says it).
              className="max-sm:[&_li:last-child]:hidden max-sm:[&_li:nth-last-child(2)>svg]:hidden"
              label={t.breadcrumbs.label}
              items={[
                { label: t.breadcrumbs.home, href: '/' },
                { label: t.destinations.title, href: '/destinations' },
                { label: d.name },
              ]}
            />
          }
        >
          {d.region ? (
            <Link
              href={`/destinations?region=${d.region.slug}`}
              className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-control font-semibold text-stone-50 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-400"
            >
              <Icon name="pin" className="size-5 text-marigold-400" />
              {d.region.name}
            </Link>
          ) : null}
          <h1 className="mt-1 font-display text-title font-semibold text-stone-50 sm:text-title-lg md:max-w-md lg:max-w-2xl">
            {d.name}
          </h1>
          <p className="mt-3 text-lg text-stone-100 md:max-w-md lg:max-w-2xl">{d.summary}</p>
        </PhotoHeader>

        <FactsPanel label={l.facts.label} facts={facts} className="sm:grid-cols-6 lg:grid-cols-5" />
        <SectionNav label={l.sectionsLabel} sections={sections} />

        <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 pb-section sm:px-6 sm:pb-section-lg lg:grid-cols-[1fr_20rem]">
          <div className="grid min-w-0 gap-section pt-10 sm:pt-12">
            <section id="overview" aria-labelledby="overview-title" className="scroll-mt-14">
              <SectionHeader id="overview-title" title={l.sections.overview} />
              <RichText text={d.description} className="mt-4" />
              {d.permits.length > 0 ? (
                <p className="mt-6 flex max-w-prose gap-2 text-stone-900">
                  <Icon name="ticket" className="mt-0.5 size-5 shrink-0 text-pipal-700" />
                  <span>
                    <span className="font-semibold">{l.permits}:</span> {d.permits.join(', ')}
                  </span>
                </p>
              ) : null}
            </section>

            <section id="route" aria-labelledby="route-title" className="min-w-0 scroll-mt-14">
              <SectionHeader
                id="route-title"
                title={l.sections.route}
                lead={l.route.lead(d.route.length)}
              />
              <RouteMapLazy
                label={l.route.mapLabel(d.name)}
                loadingText={l.route.mapLoading}
                errorText={l.route.mapError}
                tileUrl={mapTileUrl}
                attribution={l.route.mapAttribution}
                stops={d.route.map((r) => ({
                  day: r.day,
                  label: `${l.route.day(r.day)}: ${r.to}, ${t.units.meters(formatNumber(r.altitudeM))}`,
                  coords: r.coords,
                }))}
                className="mt-6 shadow-soft"
              />
              <p className="mt-2 text-sm text-stone-700">{l.route.mapNote}</p>
              <RouteDayList days={d.route} t={t} className="mt-8" />
            </section>

            <section id="guides" aria-labelledby="guides-title" className="scroll-mt-14">
              <SectionHeader id="guides-title" title={l.sections.guides} lead={l.guides.lead} />
              {d.guides.length === 0 ? (
                <p className="mt-6 text-stone-700">{l.guides.empty}</p>
              ) : (
                <ul className="mt-6 grid gap-5 md:grid-cols-2">
                  {d.guides.map((g) => (
                    <li key={g.slug}>
                      <GuideCard guide={g} t={t} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside aria-label={l.aside.label} className="hidden lg:block">
            <div className="sticky top-36 pt-12">
              <Card>
                {price('lg')}
                <p className="mt-3 text-sm text-stone-700">{l.aside.note}</p>
                {hasPackages ? (
                  <ButtonLink
                    href="#packages"
                    size="lg"
                    label={l.aside.book}
                    className="mt-5 w-full"
                  />
                ) : null}
                <ul className="mt-5 grid gap-2 border-t border-stone-200 pt-5 text-sm text-stone-700">
                  <li className="flex items-center gap-2">
                    <Icon name="tag" className="size-4 text-pipal-700" />
                    {l.aside.packages(d.packages.length)}
                  </li>
                  <li className="flex items-center gap-2">
                    <Icon name="users" className="size-4 text-pipal-700" />
                    {l.aside.guides(d.guides.length)}
                  </li>
                  <li className="flex items-center gap-2">
                    <Icon name="shield" className="size-4 text-pipal-700" />
                    {l.aside.honest}
                  </li>
                </ul>
              </Card>
            </div>
          </aside>
        </div>

        {hasPackages ? (
          <BookingBar label={l.aside.label} price={price('sm')}>
            <ButtonLink href="#packages" label={l.aside.book} className="shrink-0" />
          </BookingBar>
        ) : null}
      </div>

      <section
        id="packages"
        aria-labelledby="packages-title"
        className="-scroll-mt-4 border-t lg:scroll-mt-9 border-stone-200 bg-stone-100 py-12 sm:py-section"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeader id="packages-title" title={l.sections.packages} lead={l.packages.lead} />
          {hasPackages ? (
            <ul className="mt-6 grid gap-5">
              {d.packages.map((p) => (
                <li key={p.slug}>
                  <PackageCard pkg={p} t={t} hasBooking />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-stone-700">{l.packages.empty}</p>
          )}
        </div>
      </section>

      {faqs.length > 0 ? (
        <section
          id="faqs"
          aria-labelledby="faqs-title"
          className="scroll-mt-28 py-12 sm:py-section"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeader id="faqs-title" title={t.faqs.sectionTitle} />
            <FaqList faqs={faqs} className="mt-6 max-w-3xl" />
          </div>
        </section>
      ) : null}
    </>
  );
}
