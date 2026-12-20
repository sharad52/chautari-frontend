import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DifficultyMeter } from '@/components/destinations/DifficultyMeter';
import { RouteDayList } from '@/components/destinations/RouteDayList';
import { GuideCard } from '@/components/guides/GuideCard';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { RouteMapLazy } from '@/components/map/RouteMapLazy';
import { PackageCard } from '@/components/packages/PackageCard';
import { PriceTag } from '@/components/packages/PriceTag';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { PhotoCredit } from '@/components/ui/PhotoCredit';
import { Icon, type IconName } from '@/components/ui/Icon';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { destinationPhoto } from '@/content/photos';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { env } from '@/lib/env';
import { formatNumber } from '@/lib/format';

const t = getDictionary('en');

// "Next departure" depends on today's date in Nepal: rebuild at most hourly.
export const revalidate = 3600;

export async function generateStaticParams() {
  const slugs = await getApi().listDestinationSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<'/destinations/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const d = await getApi().getDestination(slug);
  if (!d) return { title: t.notFound.metaTitle };
  const photo = destinationPhoto(d.slug);
  return {
    title: `${d.name} trek`,
    description: d.summary,
    alternates: { canonical: `/destinations/${d.slug}` },
    openGraph: photo
      ? {
          images: [
            {
              url: photo.src.src,
              width: photo.src.width,
              height: photo.src.height,
              alt: photo.alt,
            },
          ],
        }
      : undefined,
  };
}

export default async function DestinationPage({ params }: PageProps<'/destinations/[slug]'>) {
  const { slug } = await params;
  const d = await getApi().getDestination(slug);
  if (!d) notFound();

  const photo = destinationPhoto(d.slug);
  const l = t.destination;
  const sections = [
    { id: 'overview', label: l.sections.overview },
    { id: 'route', label: l.sections.route },
    { id: 'guides', label: l.sections.guides },
    { id: 'packages', label: l.sections.packages },
  ] as const;
  const facts: Array<{ icon: IconName; label: string; value: React.ReactNode; wide?: boolean }> = [
    {
      icon: 'calendar',
      label: l.facts.days,
      value: t.units.days(d.typicalDays.min, d.typicalDays.max),
    },
    {
      icon: 'mountain',
      label: l.facts.maxAltitude,
      value: t.units.meters(formatNumber(d.maxAltitudeM)),
    },
    {
      icon: 'route',
      label: l.facts.difficulty,
      value: <DifficultyMeter level={d.difficulty} label={t.difficulty[d.difficulty]} />,
    },
    {
      icon: 'sun',
      label: l.facts.seasons,
      value: d.bestSeasons.map((s) => t.seasons[s]).join(', '),
    },
    {
      icon: 'pin',
      label: l.facts.startEnd,
      value: l.startEnd(d.startPoint, d.endPoint),
      wide: true,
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
      {/* Phones and tablets: this box ends where the packages begin, so the booking bar
          at its end stays in view until then. Desktop has the side card instead. */}
      <div className="flex flex-col lg:contents">
        {/* Phones: photo, then text on solid green. From md: text over a dark wash. */}
        <header className="relative isolate max-md:order-first flex flex-col overflow-hidden bg-pipal-900 md:min-h-128">
          <div className="z-10 mx-auto w-full max-w-6xl px-4 py-1 sm:px-6 md:pt-4">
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
          </div>
          {photo ? (
            <div className="relative aspect-2/1 md:absolute md:inset-0 md:aspect-auto">
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="100vw"
                placeholder="blur"
                preload
                fetchPriority="high"
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 hidden bg-linear-to-r from-stone-900/95 via-stone-900/80 via-60% to-stone-900/20 md:block"
              />
              <PhotoCredit photo={photo} t={t} className="max-md:bottom-2!" />
            </div>
          ) : null}
          <div className="pointer-events-none relative mx-auto mt-auto w-full max-w-6xl px-4 pt-1 pb-5 sm:px-6 md:pt-12 md:pb-24">
            <Link
              href={`/destinations?region=${d.region.slug}`}
              className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-control font-semibold text-stone-50 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-400"
            >
              <Icon name="pin" className="size-5 text-marigold-400" />
              {d.region.name}
            </Link>
            <h1 className="mt-1 font-display text-title font-semibold text-stone-50 sm:text-title-lg md:max-w-md lg:max-w-2xl">
              {d.name}
            </h1>
            <p className="mt-3 text-lg text-stone-100 md:max-w-md lg:max-w-2xl">{d.summary}</p>
          </div>
        </header>

        <section
          aria-label={l.facts.label}
          className="relative z-10 mx-auto mt-6 w-full max-w-6xl px-4 sm:px-6 md:-mt-12"
        >
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-stone-200 bg-stone-200 shadow-soft sm:grid-cols-6 lg:grid-cols-5">
            {facts.map((f, i) => (
              <div
                key={f.label}
                className={cn(
                  'flex gap-2.5 bg-stone-25 p-4 lg:col-span-1 lg:p-5',
                  i < 3 ? 'sm:col-span-2' : 'sm:col-span-3',
                  f.wide && 'col-span-2',
                )}
              >
                <Icon name={f.icon} className="mt-0.5 size-5 shrink-0 text-pipal-700" />
                <div className="min-w-0">
                  <dt className="text-sm text-stone-700">{f.label}</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{f.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </section>

        {/* Phones: right under the title, above the facts (which have nothing to focus).
            Not sticky on very short screens (a phone on its side), where it would hide the text. */}
        <nav
          aria-label={l.sectionsLabel}
          className="top-16 z-30 max-md:order-first md:mt-6 border-y border-stone-200 bg-stone-50 [@media(min-height:30rem)]:sticky"
        >
          <ul className="mx-auto grid max-w-6xl grid-cols-4 px-2 py-1 sm:flex sm:gap-2 sm:px-3">
            {sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="flex min-h-11 items-center justify-center rounded-full px-1 text-sm font-semibold text-pipal-700 hover:bg-pipal-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marigold-600 sm:px-4 sm:text-base motion-safe:transition-colors"
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 pb-section sm:px-6 sm:pb-section-lg lg:grid-cols-[1fr_20rem]">
          <div className="grid min-w-0 gap-section pt-10 sm:pt-12">
            <section id="overview" aria-labelledby="overview-title" className="scroll-mt-14">
              <SectionHeader id="overview-title" title={l.sections.overview} />
              <p className="mt-4 max-w-prose text-lg leading-relaxed text-stone-900">
                {d.overview}
              </p>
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
                tileUrl={env.mapTileUrl}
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
          <section
            aria-label={l.aside.label}
            data-booking-bar
            className="sticky bottom-0 z-35 border-t border-stone-300 bg-stone-25 lg:hidden"
          >
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
              {price('sm')}
              <ButtonLink href="#packages" label={l.aside.book} className="shrink-0" />
            </div>
          </section>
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
    </>
  );
}
