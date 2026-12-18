import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DifficultyMeter } from '@/components/destinations/DifficultyMeter';
import { RouteDayList } from '@/components/destinations/RouteDayList';
import { GuideCard } from '@/components/guides/GuideCard';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { RouteMapLazy } from '@/components/map/RouteMapLazy';
import { PackageCard } from '@/components/packages/PackageCard';
import { PriceTag } from '@/components/packages/PriceTag';
import { Photo } from '@/components/ui/Photo';
import { PhotoPlaceholder } from '@/components/ui/PhotoPlaceholder';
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

const linkClass =
  'rounded-control text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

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

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Breadcrumbs
        label={t.breadcrumbs.label}
        items={[
          { label: t.breadcrumbs.home, href: '/' },
          { label: t.destinations.title, href: '/destinations' },
          { label: d.name },
        ]}
      />

      <header className="mt-6 grid items-start gap-8 md:grid-cols-[1fr_1fr]">
        <div>
          <p className="text-sm font-semibold tracking-wide text-stone-700 uppercase">
            <Link href={`/destinations?region=${d.region.slug}`} className={linkClass}>
              {d.region.name}
            </Link>
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">{d.name}</h1>
          <p className="mt-4 max-w-prose text-lg text-stone-700">{d.summary}</p>
          <PriceTag
            price={d.fromPrice}
            prefix={t.price.from}
            suffix={t.price.perPerson}
            emptyLabel={t.price.noPackages}
            size="lg"
            className="mt-6"
          />
        </div>
        <figure>
          {photo ? (
            <Photo
              src={photo.src}
              alt={photo.alt}
              sizes="(min-width: 768px) 560px, 100vw"
              preload
              className="rounded-card"
            />
          ) : (
            <PhotoPlaceholder label={d.name} />
          )}
          {photo ? (
            <figcaption className="mt-2 text-xs text-stone-700">
              <a href={photo.credit.sourceUrl} rel="noopener" className={linkClass}>
                {t.photo.credit(photo.credit.author, photo.credit.license)}
              </a>
            </figcaption>
          ) : null}
        </figure>
      </header>

      <section aria-label={l.facts.label} className="mt-8">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-card border border-stone-200 bg-stone-100 p-4 sm:p-6 md:grid-cols-5">
          <div>
            <dt className="text-sm text-stone-700">{l.facts.days}</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums">
              {t.units.days(d.typicalDays.min, d.typicalDays.max)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-stone-700">{l.facts.maxAltitude}</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums">
              {t.units.meters(formatNumber(d.maxAltitudeM))}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-stone-700">{l.facts.difficulty}</dt>
            <dd className="mt-0.5 text-lg font-semibold">
              <DifficultyMeter level={d.difficulty} label={t.difficulty[d.difficulty]} />
            </dd>
          </div>
          <div>
            <dt className="text-sm text-stone-700">{l.facts.seasons}</dt>
            <dd className="mt-0.5 text-lg font-semibold">
              {d.bestSeasons.map((s) => t.seasons[s]).join(', ')}
            </dd>
          </div>
          <div className="col-span-2 md:col-span-1">
            <dt className="text-sm text-stone-700">{l.facts.startEnd}</dt>
            <dd className="mt-0.5 text-lg font-semibold">{l.startEnd(d.startPoint, d.endPoint)}</dd>
          </div>
        </dl>
      </section>

      <nav
        aria-label={l.sectionsLabel}
        className="sticky top-0 z-10 -mx-4 mt-8 border-b border-stone-200 bg-stone-50 px-4 sm:-mx-6 sm:px-6"
      >
        <ul className="flex gap-1 overflow-x-auto">
          {sections.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="inline-flex min-h-11 items-center rounded-control px-3 font-semibold whitespace-nowrap text-stone-700 hover:bg-stone-100 hover:text-pipal-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marigold-600"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <section id="overview" aria-labelledby="overview-title" className="scroll-mt-16 py-10">
        <SectionHeader id="overview-title" title={l.sections.overview} />
        <p className="mt-4 max-w-prose text-lg leading-relaxed">{d.overview}</p>
      </section>

      <section
        id="route"
        aria-labelledby="route-title"
        className="scroll-mt-16 border-t border-stone-200 py-10"
      >
        <SectionHeader
          id="route-title"
          title={l.sections.route}
          lead={l.route.lead(d.route.length)}
        />
        <div className="mt-6 grid items-start gap-8 lg:grid-cols-[3fr_2fr]">
          <div className="lg:sticky lg:top-16">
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
            <p className="mt-2 text-sm text-stone-700">{l.route.mapNote}</p>
          </div>
          <RouteDayList days={d.route} t={t} />
        </div>
      </section>

      <section
        id="packages"
        aria-labelledby="packages-title"
        className="scroll-mt-16 border-t border-stone-200 py-10"
      >
        <SectionHeader id="packages-title" title={l.sections.packages} lead={l.packages.lead} />
        {d.packages.length === 0 ? (
          <p className="mt-6 text-stone-700">{l.packages.empty}</p>
        ) : (
          <ul className="mt-6 grid gap-4">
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
        className="scroll-mt-16 border-t border-stone-200 py-10"
      >
        <SectionHeader id="guides-title" title={l.sections.guides} lead={l.guides.lead} />
        {d.guides.length === 0 ? (
          <p className="mt-6 text-stone-700">{l.guides.empty}</p>
        ) : (
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {d.guides.map((g) => (
              <li key={g.slug}>
                <GuideCard guide={g} t={t} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
