import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RouteDayList } from '@/components/destinations/RouteDayList';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { DepartureList } from '@/components/packages/DepartureList';
import { PriceTag } from '@/components/packages/PriceTag';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';
import { todayInNepal } from '@/lib/dates';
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

function Tick({ ok }: { ok: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={ok ? 'mt-1 size-4 shrink-0 text-pipal-700' : 'mt-1 size-4 shrink-0 text-stone-700'}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ok ? <path d="m3 8.5 3 3 7-7" /> : <path d="M4 4l8 8M12 4l-8 8" />}
    </svg>
  );
}

export default async function PackagePage({ params }: PageProps<'/packages/[slug]'>) {
  const { slug } = await params;
  const p = await getApi().getPackage(slug);
  if (!p) notFound();

  const l = t.package;
  const today = todayInNepal();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Breadcrumbs
        label={t.breadcrumbs.label}
        items={[
          { label: t.breadcrumbs.home, href: '/' },
          { label: t.destinations.title, href: '/destinations' },
          { label: p.destination.name, href: `/destinations/${p.destination.slug}` },
          { label: p.title },
        ]}
      />

      <header className="mt-6 grid items-start gap-8 md:grid-cols-[1fr_20rem]">
        <div>
          <h1 className="font-display text-4xl font-semibold">{p.title}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-stone-700">
            {l.by}{' '}
            <span className="font-semibold text-stone-900">
              {p.agency.name}, {p.agency.basedIn}
            </span>
            {p.agency.isSample ? <SampleDataBadge label={t.badges.sampleData} /> : null}
          </p>
          <p className="mt-3 max-w-prose text-stone-700">{p.agency.about}</p>
        </div>
        <div className="rounded-card border border-stone-200 bg-stone-100 p-4 sm:p-6">
          <PriceTag
            price={p.pricePerPerson}
            suffix={l.perPerson}
            emptyLabel={t.price.noPackages}
            size="lg"
          />
          <p className="mt-3 text-sm text-stone-700">{l.priceNote}</p>
          <ButtonLink href={`/packages/${p.slug}/book`} size="lg" className="mt-4 w-full">
            {l.bookCta}
          </ButtonLink>
        </div>
      </header>

      <section aria-label={l.facts.label} className="mt-8">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-card border border-stone-200 p-4 sm:p-6 md:grid-cols-4">
          <div>
            <dt className="text-sm text-stone-700">{l.facts.duration}</dt>
            <dd className="mt-0.5 text-lg font-semibold">
              {t.units.days(p.durationDays, p.durationDays)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-stone-700">{l.facts.group}</dt>
            <dd className="mt-0.5 text-lg font-semibold">
              {t.destination.packages.groupRange(p.groupSize.min, p.groupSize.max)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-stone-700">{l.facts.guide}</dt>
            <dd className="mt-0.5 text-lg font-semibold">
              {p.guide ? (
                <Link href={`/guides/${p.guide.slug}`} className={linkClass}>
                  {p.guide.name}
                </Link>
              ) : (
                t.destination.packages.noGuide
              )}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-stone-700">{l.facts.destination}</dt>
            <dd className="mt-0.5 text-lg font-semibold">
              <Link href={`/destinations/${p.destination.slug}`} className={linkClass}>
                {p.destination.name}
              </Link>
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="departures-title" className="mt-10">
        <SectionHeader id="departures-title" title={l.departures} lead={l.departuresLead} />
        {p.departures.length === 0 ? (
          <p className="mt-6 text-stone-700">{l.noDepartures}</p>
        ) : (
          <DepartureList
            departures={p.departures}
            packageSlug={p.slug}
            today={today}
            t={t}
            className="mt-6"
          />
        )}
      </section>

      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <section aria-labelledby="included-title">
          <h2 id="included-title" className="font-display text-2xl font-semibold">
            {l.included}
          </h2>
          <ul className="mt-4 grid gap-2">
            {p.included.map((item) => (
              <li key={item} className="flex gap-2">
                <Tick ok />
                {item}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="not-included-title">
          <h2 id="not-included-title" className="font-display text-2xl font-semibold">
            {l.notIncluded}
          </h2>
          <ul className="mt-4 grid gap-2">
            {p.notIncluded.map((item) => (
              <li key={item} className="flex gap-2 text-stone-700">
                <Tick ok={false} />
                {item}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-labelledby="itinerary-title" className="mt-10 border-t border-stone-200 pt-10">
        <SectionHeader id="itinerary-title" title={l.itinerary} lead={l.itineraryLead} />
        <RouteDayList days={p.itinerary} t={t} className="mt-6" />
      </section>
    </div>
  );
}
