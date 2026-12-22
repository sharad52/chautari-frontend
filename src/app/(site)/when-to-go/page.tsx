import type { Metadata } from 'next';
import Link from 'next/link';
import { SeasonTrekCard } from '@/components/destinations/SeasonTrekCard';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';
import { todayInNepal } from '@/lib/dates';
import { nextTripInSeason, seasonOrder } from '@/lib/seasons';

const t = getDictionary('en');
const l = t.whenToGo;

// The next trips depend on today's date in Nepal: rebuild at most hourly.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: l.metaTitle,
  description: l.metaDescription,
  alternates: { canonical: '/when-to-go' },
};

export default async function WhenToGoPage() {
  const api = getApi();
  const [destinations, slugs] = await Promise.all([api.listDestinations(), api.listPackageSlugs()]);
  // Package lists carry only the soonest date, which may be out of season: read every date.
  const details = await Promise.all(slugs.map((slug) => api.getPackage(slug)));
  const packages = details.filter((p) => p !== null);
  const today = todayInNepal();

  return (
    <>
      <PageHeader
        title={l.title}
        lead={l.lead}
        breadcrumbs={{
          label: t.breadcrumbs.label,
          items: [{ label: t.breadcrumbs.home, href: '/' }, { label: l.title }],
        }}
      >
        <nav aria-label={l.jumpLabel} className="mt-5 max-w-3xl">
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {seasonOrder.map((s) => (
              <li key={s}>
                <a
                  href={`#${s}`}
                  className="block min-h-11 rounded-control border border-stone-500 bg-stone-25 px-3 py-1.5 hover:border-pipal-700 hover:bg-pipal-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 motion-safe:transition-colors"
                >
                  <span className="block font-semibold text-pipal-700">{l.seasons[s].short}</span>
                  <span className="block text-sm text-stone-700">{l.seasons[s].monthsShort}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </PageHeader>

      <section
        aria-labelledby="by-trek-title"
        className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-section"
      >
        <SectionHeader id="by-trek-title" title={l.trek.title} lead={l.trek.lead} />
        <ul className="mt-6 grid gap-6 sm:mt-8 md:grid-cols-2 lg:grid-cols-3">
          {destinations.map((d) => (
            <li key={d.slug}>
              <SeasonTrekCard
                destination={d}
                trip={nextTripInSeason(
                  packages.filter((p) => p.destinationId === d.id),
                  d.bestSeasons,
                  today,
                )}
                t={t}
              />
            </li>
          ))}
        </ul>
        <ButtonLink
          href="/packages"
          size="lg"
          label={l.cta}
          endContent={<Icon name="arrowRight" className="size-5" />}
          className="mt-8 max-sm:w-full"
        />
      </section>

      <section
        aria-labelledby="seasons-title"
        className="border-t border-stone-200 bg-stone-100 py-12 sm:py-section"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeader id="seasons-title" title={l.seasonsTitle} />
          <ul className="mt-6 grid gap-6 sm:mt-8 md:grid-cols-2">
            {seasonOrder.map((s) => {
              const treks = destinations.filter((d) => d.bestSeasons.includes(s));
              return (
                <li key={s} id={s}>
                  <Card className="h-full">
                    <p className="flex items-center gap-2 font-semibold text-pipal-700">
                      <Icon name="calendar" className="size-5" />
                      {l.seasons[s].months}
                    </p>
                    <h3 className="mt-1.5 font-display text-2xl font-semibold">
                      {l.seasons[s].name}
                    </h3>
                    <p className="mt-2 text-stone-700">{l.seasons[s].body}</p>
                    <div className="mt-4 border-t border-stone-200 pt-3">
                      <p className="font-semibold">{l.goodFor}</p>
                      {treks.length > 0 ? (
                        <ul className="flex flex-wrap gap-x-5">
                          {treks.map((d) => (
                            <li key={d.slug}>
                              <Link
                                href={`/destinations/${d.slug}`}
                                className="inline-flex min-h-11 items-center rounded-control text-pipal-700 underline underline-offset-4 hover:text-pipal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                              >
                                {d.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-stone-700">{l.goodForNone}</p>
                      )}
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </>
  );
}
