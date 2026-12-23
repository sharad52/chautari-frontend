import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DifficultyMeter } from '@/components/destinations/DifficultyMeter';
import { RouteDayList } from '@/components/destinations/RouteDayList';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { FactsPanel, type Fact } from '@/components/layout/FactsPanel';
import { PhotoHeader } from '@/components/layout/PhotoHeader';
import { FaqList } from '@/components/faqs/FaqList';
import { SectionNav } from '@/components/layout/SectionNav';
import { RouteMapLazy } from '@/components/map/RouteMapLazy';
import { BookingBar } from '@/components/packages/BookingBar';
import { DepartureList } from '@/components/packages/DepartureList';
import { PriceTag } from '@/components/packages/PriceTag';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { RichText } from '@/components/content/RichText';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { getDictionary } from '@/i18n';
import { departureBlockReason } from '@/lib/booking-rules';
import { formatDate, todayInNepal } from '@/lib/dates';
import { env } from '@/lib/env';
import { formatNumber } from '@/lib/format';
import { formatMoney } from '@/lib/money';
import { listPublicFaqs } from '@/server/public/faqs';
import { getPublicPackage, publishedPackageSlugs } from '@/server/public/packages';

const t = getDictionary('en');

// Departure states depend on today's date in Nepal: rebuild at most hourly.
// Admin changes revalidate the page at once (src/server/admin/packages.ts, departures.ts).
export const revalidate = 3600;

export async function generateStaticParams() {
  return (await publishedPackageSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<'/packages/[slug]'>): Promise<Metadata> {
  const p = await getPublicPackage((await params).slug);
  if (!p) return { title: t.notFound.metaTitle };
  return {
    title: p.seo.title ?? p.title,
    description:
      p.seo.description ??
      t.package.metaDescription(p.durationDays, formatMoney(p.pricePerPerson), p.destination.name),
    alternates: { canonical: `/packages/${p.slug}` },
  };
}

const linkClass =
  'inline-flex min-h-11 items-center rounded-control font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

export default async function PackagePage({ params }: PageProps<'/packages/[slug]'>) {
  const { slug } = await params;
  const [p, faqs] = await Promise.all([
    getPublicPackage(slug),
    listPublicFaqs({ scope: 'package', slug }, { quiet: true }),
  ]);
  if (!p) notFound();

  const l = t.package;
  const trek = p.destination;
  const today = todayInNepal();
  const next = p.departures.find((d) => departureBlockReason(d, today) === null) ?? null;
  const routeDays = p.itinerary.at(-1)?.day ?? 0;
  const bookHref = `/packages/${p.slug}/book`;
  const sections = [
    { id: 'included', label: l.sections.included },
    { id: 'dates', label: l.sections.dates },
    { id: 'route', label: l.sections.route },
    { id: 'policy', label: l.sections.policy },
    ...(faqs.length > 0 ? [{ id: 'faqs', label: t.faqs.sectionTitle }] : []),
  ];
  const facts: Fact[] = [
    { icon: 'clock', label: l.facts.duration, value: t.units.days(p.durationDays, p.durationDays) },
    {
      icon: 'user',
      label: p.guides.length > 1 ? l.facts.guides : l.facts.guide,
      value:
        p.guides.length > 0 ? (
          <span className="flex flex-wrap gap-x-3">
            {p.guides.map((g) => (
              <Link key={g.slug} href={`/guides/${g.slug}`} className={`${linkClass} -my-2.5`}>
                {g.name}
              </Link>
            ))}
          </span>
        ) : (
          t.destination.packages.noGuide
        ),
    },
    {
      icon: 'calendar',
      label: t.destination.packages.nextDeparture,
      value: next ? (
        <time dateTime={next.startDate}>{formatDate(next.startDate)}</time>
      ) : (
        t.destination.packages.noDeparture
      ),
    },
    {
      icon: 'users',
      label: l.facts.group,
      value: t.destination.packages.groupRange(p.groupSize.min, p.groupSize.max),
    },
    {
      icon: 'mountain',
      label: t.destination.facts.maxAltitude,
      value: t.units.meters(formatNumber(trek.maxAltitudeM)),
    },
    {
      icon: 'route',
      label: t.destination.facts.difficulty,
      value: <DifficultyMeter level={trek.difficulty} label={t.difficulty[trek.difficulty]} />,
    },
  ];

  const list = (items: string[], icon: 'check' | 'x') => (
    <ul className="mt-4 grid gap-3">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <Icon name={icon} className="mt-0.5 size-5 shrink-0 text-pipal-700" strokeWidth={2.25} />
          {item}
        </li>
      ))}
    </ul>
  );

  return (
    // The booking bar at the end stays in view on phones and tablets; desktop has the side card.
    <div className="flex flex-col">
      <PhotoHeader
        photo={p.photo}
        t={t}
        breadcrumbs={
          <Breadcrumbs
            inverse
            parentOnPhones
            label={t.breadcrumbs.label}
            items={[
              { label: t.breadcrumbs.home, href: '/' },
              { label: t.destinations.title, href: '/destinations' },
              { label: trek.name, href: `/destinations/${trek.slug}` },
              { label: p.title },
            ]}
          />
        }
      >
        <h1 className="mt-3 font-display text-title leading-tight font-semibold text-balance text-stone-50 md:max-w-md md:text-5xl lg:max-w-2xl">
          {p.title}
        </h1>
        <p className="mt-3 flex items-center gap-2 text-lg text-stone-50 md:max-w-md lg:max-w-2xl">
          <Icon name="route" className="size-5 shrink-0 text-marigold-400" />
          <span>
            <span className="sr-only">{t.destination.packages.route}: </span>
            {t.destination.startEnd(trek.startPoint, trek.endPoint)}
          </span>
        </p>
        {p.isSample ? <SampleDataBadge label={t.badges.sampleData} className="mt-3" /> : null}
      </PhotoHeader>

      <FactsPanel label={l.facts.label} facts={facts} className="sm:grid-cols-3" />
      <SectionNav label={t.destination.sectionsLabel} sections={sections} />

      <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 pb-section sm:px-6 sm:pb-section-lg lg:grid-cols-[1fr_20rem]">
        <div className="grid min-w-0 gap-section pt-10 sm:pt-12">
          <section id="included" aria-labelledby="included-title" className="scroll-mt-14">
            <SectionHeader id="included-title" title={l.includedTitle} />
            <div className="mt-6 grid items-start gap-5 md:grid-cols-2">
              <Card>
                <h3 className="font-display text-2xl font-semibold">{l.included}</h3>
                {list(p.included, 'check')}
              </Card>
              <div className="rounded-card border border-stone-200 bg-stone-100 p-card">
                <h3 className="font-display text-2xl font-semibold">{l.notIncluded}</h3>
                {list(p.notIncluded, 'x')}
              </div>
            </div>
          </section>

          <section id="dates" aria-labelledby="dates-title" className="scroll-mt-14">
            <SectionHeader id="dates-title" title={l.departures} lead={l.departuresLead} />
            {p.departures.length === 0 ? (
              <p className="mt-6 text-stone-700">{l.noDepartures}</p>
            ) : (
              <DepartureList
                departures={p.departures}
                packageSlug={p.slug}
                groupSize={p.groupSize}
                today={today}
                t={t}
                className="mt-6"
              />
            )}
          </section>

          <section id="route" aria-labelledby="route-title" className="min-w-0 scroll-mt-14">
            <SectionHeader
              id="route-title"
              title={l.itinerary}
              // Only call it this trip's plan when it covers the whole trip.
              lead={
                routeDays === p.durationDays
                  ? l.itineraryLead
                  : l.referenceLead(routeDays, p.durationDays)
              }
            />
            <RouteMapLazy
              label={t.destination.route.mapLabel(trek.name)}
              loadingText={t.destination.route.mapLoading}
              errorText={t.destination.route.mapError}
              tileUrl={env.mapTileUrl}
              attribution={t.destination.route.mapAttribution}
              stops={p.itinerary.map((r) => ({
                day: r.day,
                label: `${t.destination.route.day(r.day)}: ${r.to}, ${t.units.meters(formatNumber(r.altitudeM))}`,
                coords: r.coords,
              }))}
              className="mt-6 shadow-soft"
            />
            <RouteDayList days={p.itinerary} t={t} className="mt-8" />
            <p className="mt-6">
              <Link href={`/destinations/${trek.slug}`} className={linkClass}>
                {l.moreAbout(trek.name)}
              </Link>
            </p>
          </section>

          <section id="policy" aria-labelledby="policy-title" className="scroll-mt-14">
            <SectionHeader id="policy-title" title={l.policyTitle} />
            {p.cancellationPolicy ? (
              <RichText text={p.cancellationPolicy} className="mt-4 max-w-prose" />
            ) : (
              <p className="mt-4 max-w-prose text-stone-700">{l.noPolicy}</p>
            )}
          </section>

          {faqs.length > 0 ? (
            <section id="faqs" aria-labelledby="faqs-title" className="scroll-mt-14">
              <SectionHeader id="faqs-title" title={t.faqs.sectionTitle} />
              <FaqList faqs={faqs} className="mt-4" />
            </section>
          ) : null}
        </div>

        <aside aria-label={l.barLabel} className="hidden lg:block">
          <div className="sticky top-36 pt-12">
            <Card>
              <PriceTag
                price={p.pricePerPerson}
                suffix={l.perPerson}
                emptyLabel={t.price.noPackages}
                tone="plain"
                size="lg"
              />
              <p className="mt-3 text-sm text-stone-700">{l.priceNote}</p>
              {next ? (
                <>
                  <ButtonLink href={bookHref} size="lg" label={l.bookCta} className="mt-5 w-full" />
                  <p className="mt-5 flex items-start gap-2 border-t border-stone-200 pt-5 text-sm text-stone-700">
                    <Icon name="calendar" className="mt-0.5 size-4 text-pipal-700" />
                    <span>
                      {t.destination.packages.nextDeparture}:{' '}
                      <time dateTime={next.startDate} className="font-semibold text-stone-900">
                        {formatDate(next.startDate)}
                      </time>
                      <span className="block">{t.departure.seatsLeft(next.seatsLeft)}</span>
                    </span>
                  </p>
                </>
              ) : (
                <p className="mt-5 font-semibold">{t.destination.packages.noDeparture}</p>
              )}
            </Card>
          </div>
        </aside>
      </div>

      <BookingBar
        label={l.barLabel}
        // Two short lines, so the button fits beside them on a phone.
        price={
          <span>
            <span className="block text-sm text-stone-700">{t.booking.summary.perPerson}</span>
            <span className="block font-display text-xl leading-tight font-semibold tabular-nums">
              {formatMoney(p.pricePerPerson)}
            </span>
          </span>
        }
      >
        {next ? (
          <ButtonLink href={bookHref} label={l.bookCta} className="shrink-0" />
        ) : (
          <span className="font-semibold">{t.destination.packages.noDeparture}</span>
        )}
      </BookingBar>
    </div>
  );
}
