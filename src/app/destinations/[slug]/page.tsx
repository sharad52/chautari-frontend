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
import { buttonStyles } from '@/components/ui/buttonStyles';
import { PhotoCredit } from '@/components/ui/PhotoCredit';
import { Icon, type IconName } from '@/components/ui/Icon';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { destinationPhoto } from '@/content/photos';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';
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
    { id: 'packages', label: l.sections.packages },
    { id: 'guides', label: l.sections.guides },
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

  const priceCard = (
    <div className="rounded-card border border-stone-200 bg-stone-25 p-6 shadow-soft">
      <PriceTag
        price={d.fromPrice}
        prefix={t.price.from}
        suffix={t.price.perPerson}
        emptyLabel={t.price.noPackages}
        tone="plain"
        size="lg"
      />
      <p className="mt-3 text-sm text-stone-700">{l.aside.note}</p>
      <a href="#packages" className={buttonStyles('primary', 'lg', 'mt-5 w-full')}>
        {l.aside.compare(d.packages.length)}
        <Icon name="arrowRight" className="size-5" />
      </a>
      <ul className="mt-5 grid gap-2 border-t border-stone-200 pt-5 text-sm text-stone-700">
        <li className="flex items-center gap-2">
          <Icon name="users" className="size-4 text-pipal-700" />
          {l.aside.guides(d.guides.length)}
        </li>
        <li className="flex items-center gap-2">
          <Icon name="shield" className="size-4 text-pipal-700" />
          {l.aside.honest}
        </li>
      </ul>
    </div>
  );

  return (
    <>
      <header className="relative isolate flex min-h-[min(72svh,42rem)] flex-col overflow-hidden bg-pipal-900">
        {photo ? (
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            sizes="100vw"
            placeholder="blur"
            preload
            fetchPriority="high"
            className="-z-20 object-cover"
          />
        ) : null}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-t from-stone-900/95 via-stone-900/45 to-stone-900/35"
        />
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pt-4 pb-28 sm:px-6 sm:pb-32">
          <Breadcrumbs
            inverse
            label={t.breadcrumbs.label}
            items={[
              { label: t.breadcrumbs.home, href: '/' },
              { label: t.destinations.title, href: '/destinations' },
              { label: d.name },
            ]}
          />
          <div className="mt-auto pt-24">
            <Link
              href={`/destinations?region=${d.region.slug}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-50/30 bg-stone-900/40 px-4 text-sm font-semibold text-stone-50 backdrop-blur-sm hover:bg-stone-50 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-400 motion-safe:transition-colors"
            >
              <Icon name="pin" className="size-4 text-marigold-400" />
              {d.region.name}
            </Link>
            <h1 className="mt-4 font-display text-5xl leading-[1.05] font-semibold text-stone-50 sm:text-6xl lg:text-7xl">
              {d.name}
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-stone-100 sm:text-xl">{d.summary}</p>
          </div>
        </div>
        {photo ? <PhotoCredit photo={photo} t={t} /> : null}
      </header>

      <section
        aria-label={l.facts.label}
        className="relative z-10 mx-auto -mt-16 max-w-6xl px-4 sm:px-6"
      >
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-panel border border-stone-200 bg-stone-200 shadow-lift md:grid-cols-5">
          {facts.map((f) => (
            <div
              key={f.label}
              className={`flex gap-3 bg-stone-25 p-5 ${f.wide ? 'col-span-2 md:col-span-1' : ''}`}
            >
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
      </section>

      <nav
        aria-label={l.sectionsLabel}
        className="sticky top-16 z-30 mt-8 border-b border-stone-200 bg-stone-50/90 backdrop-blur-md"
      >
        <ul className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2 sm:px-6">
          {sections.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="inline-flex min-h-11 items-center rounded-full px-4 font-semibold whitespace-nowrap text-stone-700 hover:bg-pipal-100 hover:text-pipal-800 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marigold-600 motion-safe:transition-colors"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 sm:px-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          <section id="overview" aria-labelledby="overview-title" className="scroll-mt-36 pt-12">
            <SectionHeader id="overview-title" title={l.sections.overview} />
            <p className="mt-5 max-w-prose text-lg leading-relaxed text-stone-900">{d.overview}</p>
            <div className="mt-8 lg:hidden">{priceCard}</div>
          </section>

          <section
            id="route"
            aria-labelledby="route-title"
            className="mt-16 scroll-mt-36 border-t border-stone-200 pt-12"
          >
            <SectionHeader
              id="route-title"
              title={l.sections.route}
              lead={l.route.lead(d.route.length)}
            />
            <div className="mt-8 overflow-hidden rounded-card border border-stone-200 shadow-soft">
              <RouteMapLazy
                label={l.route.mapLabel(d.name)}
                loadingText={l.route.mapLoading}
                tileUrl={env.mapTileUrl}
                attribution={l.route.mapAttribution}
                stops={d.route.map((r) => ({
                  day: r.day,
                  label: `${l.route.day(r.day)}: ${r.to}, ${t.units.meters(formatNumber(r.altitudeM))}`,
                  coords: r.coords,
                }))}
              />
            </div>
            <p className="mt-2 text-sm text-stone-700">{l.route.mapNote}</p>
            <RouteDayList days={d.route} t={t} className="mt-10" />
          </section>

          <section
            id="packages"
            aria-labelledby="packages-title"
            className="mt-16 scroll-mt-36 border-t border-stone-200 pt-12"
          >
            <SectionHeader id="packages-title" title={l.sections.packages} lead={l.packages.lead} />
            {d.packages.length === 0 ? (
              <p className="mt-6 text-stone-700">{l.packages.empty}</p>
            ) : (
              <ul className="mt-8 grid gap-5">
                {d.packages.map((p) => (
                  <li key={p.slug}>
                    <PackageCard pkg={p} t={t} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            id="guides"
            aria-labelledby="guides-title"
            className="mt-16 scroll-mt-36 border-t border-stone-200 pt-12"
          >
            <SectionHeader id="guides-title" title={l.sections.guides} lead={l.guides.lead} />
            {d.guides.length === 0 ? (
              <p className="mt-6 text-stone-700">{l.guides.empty}</p>
            ) : (
              <ul className="mt-8 grid gap-5 md:grid-cols-2">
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
          <div className="sticky top-36 pt-12">{priceCard}</div>
        </aside>
      </div>
    </>
  );
}
