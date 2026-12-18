import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RouteDayList } from '@/components/destinations/RouteDayList';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { DepartureList } from '@/components/packages/DepartureList';
import { PriceTag } from '@/components/packages/PriceTag';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { PhotoCredit } from '@/components/ui/PhotoCredit';
import { Icon, type IconName } from '@/components/ui/Icon';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { destinationPhoto } from '@/content/photos';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';
import { departureBlockReason } from '@/lib/booking-rules';
import { formatDate, todayInNepal } from '@/lib/dates';
import { formatMoney } from '@/lib/money';

const t = getDictionary('en');

// Departure states depend on today's date in Nepal: rebuild at most hourly.
export const revalidate = 3600;

export async function generateStaticParams() {
  const slugs = await getApi().listPackageSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<'/packages/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const p = await getApi().getPackage(slug);
  if (!p) return { title: t.notFound.metaTitle };
  return {
    title: p.title,
    description: `${p.durationDays} days, ${formatMoney(p.pricePerPerson)} per person, with ${p.agency.name}. ${p.destination.summary}`,
    alternates: { canonical: `/packages/${p.slug}` },
  };
}

const linkClass =
  'rounded-control text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

export default async function PackagePage({ params }: PageProps<'/packages/[slug]'>) {
  const { slug } = await params;
  const p = await getApi().getPackage(slug);
  if (!p) notFound();

  const l = t.package;
  const today = todayInNepal();
  const photo = destinationPhoto(p.destination.slug);
  const next = p.departures.find((d) => departureBlockReason(d, today) === null) ?? null;
  const facts: Array<{ icon: IconName; label: string; value: React.ReactNode }> = [
    { icon: 'clock', label: l.facts.duration, value: t.units.days(p.durationDays, p.durationDays) },
    {
      icon: 'users',
      label: l.facts.group,
      value: t.destination.packages.groupRange(p.groupSize.min, p.groupSize.max),
    },
    {
      icon: 'user',
      label: l.facts.guide,
      value: p.guide ? (
        <Link href={`/guides/${p.guide.slug}`} className={linkClass}>
          {p.guide.name}
        </Link>
      ) : (
        t.destination.packages.noGuide
      ),
    },
    {
      icon: 'pin',
      label: l.facts.destination,
      value: (
        <Link href={`/destinations/${p.destination.slug}`} className={linkClass}>
          {p.destination.name}
        </Link>
      ),
    },
  ];

  const priceCard = (
    <Card>
      <PriceTag
        price={p.pricePerPerson}
        suffix={l.perPerson}
        emptyLabel={t.price.noPackages}
        tone="plain"
        size="lg"
      />
      <p className="mt-3 text-sm text-stone-700">{l.priceNote}</p>
      <ButtonLink
        href={`/packages/${p.slug}/book`}
        size="lg"
        label={l.bookCta}
        endContent={<Icon name="arrowRight" className="size-5" />}
        className="mt-5 w-full"
      />
      {next ? (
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
      ) : null}
    </Card>
  );

  return (
    <>
      <header className="relative isolate flex min-h-[min(56svh,34rem)] flex-col overflow-hidden bg-pipal-900">
        {photo ? (
          <Image
            src={photo.src}
            alt=""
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
          className="absolute inset-0 -z-10 bg-linear-to-t from-stone-900/95 via-stone-900/60 to-stone-900/40"
        />
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pt-4 pb-28 sm:px-6 sm:pb-32">
          <Breadcrumbs
            inverse
            label={t.breadcrumbs.label}
            items={[
              { label: t.breadcrumbs.home, href: '/' },
              { label: t.destinations.title, href: '/destinations' },
              { label: p.destination.name, href: `/destinations/${p.destination.slug}` },
              { label: p.title },
            ]}
          />
          <div className="mt-auto pt-16">
            <p className="flex flex-wrap items-center gap-2 text-stone-100">
              {l.by}{' '}
              <span className="font-semibold text-stone-50">
                {p.agency.name}, {p.agency.basedIn}
              </span>
              {p.agency.isSample ? <SampleDataBadge label={t.badges.sampleData} /> : null}
            </p>
            <h1 className="mt-3 max-w-4xl font-display text-4xl leading-[1.08] font-semibold text-stone-50 sm:text-5xl lg:text-6xl">
              {p.title}
            </h1>
          </div>
        </div>
        {photo ? <PhotoCredit photo={photo} t={t} /> : null}
      </header>

      <section
        aria-label={l.facts.label}
        className="relative z-10 mx-auto -mt-16 max-w-6xl px-4 sm:px-6"
      >
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-panel border border-stone-200 bg-stone-200 shadow-lift md:grid-cols-4">
          {facts.map((f) => (
            <div key={f.label} className="flex gap-3 bg-stone-25 p-5">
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

      <div className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 sm:px-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          <section aria-labelledby="about-title" className="pt-12">
            <h2 id="about-title" className="sr-only">
              {t.guide.agencyTitle}
            </h2>
            <p className="max-w-prose text-lg leading-relaxed text-stone-900">{p.agency.about}</p>
            <div className="mt-8 lg:hidden">{priceCard}</div>
          </section>

          <section
            aria-labelledby="departures-title"
            className="mt-14 border-t border-stone-200 pt-12"
          >
            <SectionHeader id="departures-title" title={l.departures} lead={l.departuresLead} />
            {p.departures.length === 0 ? (
              <p className="mt-6 text-stone-700">{l.noDepartures}</p>
            ) : (
              <DepartureList
                departures={p.departures}
                packageSlug={p.slug}
                today={today}
                t={t}
                className="mt-8"
              />
            )}
          </section>

          <div className="mt-14 grid gap-5 border-t border-stone-200 pt-12 md:grid-cols-2">
            <section
              aria-labelledby="included-title"
              className="rounded-card border border-stone-200 bg-stone-25 p-6 shadow-soft"
            >
              <h2 id="included-title" className="font-display text-2xl font-semibold">
                {l.included}
              </h2>
              <ul className="mt-5 grid gap-3">
                {p.included.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-pipal-100 text-pipal-700">
                      <Icon name="check" className="size-4" strokeWidth={2.25} />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </section>
            <section
              aria-labelledby="not-included-title"
              className="rounded-card border border-stone-200 bg-stone-100 p-6"
            >
              <h2 id="not-included-title" className="font-display text-2xl font-semibold">
                {l.notIncluded}
              </h2>
              <ul className="mt-5 grid gap-3 text-stone-700">
                {p.notIncluded.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-200 text-stone-700">
                      <Icon name="x" className="size-4" strokeWidth={2.25} />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section
            aria-labelledby="itinerary-title"
            className="mt-14 border-t border-stone-200 pt-12"
          >
            <SectionHeader id="itinerary-title" title={l.itinerary} lead={l.itineraryLead} />
            <RouteDayList days={p.itinerary} t={t} className="mt-10" />
          </section>
        </div>

        <aside aria-label={l.bookCta} className="hidden lg:block">
          <div className="sticky top-24 pt-12">{priceCard}</div>
        </aside>
      </div>
    </>
  );
}
