import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BookingFlow } from '@/components/booking/BookingFlow';
import { PageHeader } from '@/components/layout/PageHeader';
import { Icon, type IconName } from '@/components/ui/Icon';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import { getDictionary } from '@/i18n';
import { getApi, isDemoMode } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import { sampleDepartureId } from '@/server/public/booking-bridge';

const t = getDictionary('en');

export async function generateMetadata({
  params,
}: PageProps<'/packages/[slug]/book'>): Promise<Metadata> {
  const { slug } = await params;
  const p = await getApi().getPackage(slug);
  return {
    title: p ? t.booking.metaTitle(p.title) : t.booking.title,
    robots: { index: false, follow: false },
  };
}

export default async function BookPage({
  params,
  searchParams,
}: PageProps<'/packages/[slug]/book'>) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const p = await getApi().getPackage(slug);
  if (!p) notFound();
  const departure = sampleDepartureId(
    p.departures,
    typeof query.departure === 'string' ? query.departure : undefined,
  );
  const f = t.booking.facts;
  const facts: Array<{ icon: IconName; label: string; value: string }> = [
    {
      icon: 'route',
      label: f.route,
      value: t.destination.startEnd(p.destination.startPoint, p.destination.endPoint),
    },
    { icon: 'clock', label: f.length, value: t.units.days(p.durationDays, p.durationDays) },
    { icon: 'user', label: f.guide, value: p.guide ? f.guideName(p.guide.name) : f.noGuide },
    { icon: 'tag', label: f.price, value: `${formatMoney(p.pricePerPerson)} ${t.price.perPerson}` },
  ];

  return (
    <>
      <PageHeader
        title={t.booking.title}
        lead={
          <p>
            <span className="font-semibold text-stone-900">{p.title}</span>, {p.agency.name}
          </p>
        }
        breadcrumbs={{
          label: t.breadcrumbs.label,
          // Four long names: phones get a link back to the package instead.
          parentOnPhones: true,
          items: [
            { label: t.breadcrumbs.home, href: '/' },
            { label: p.destination.name, href: `/destinations/${p.destination.slug}` },
            { label: p.title, href: `/packages/${p.slug}` },
            { label: t.booking.title },
          ],
        }}
      >
        <dl className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
          {facts.map((f) => (
            <div key={f.label} className="flex items-center gap-2">
              <dt>
                <Icon name={f.icon} className="size-5 text-pipal-700" />
                <span className="sr-only">{f.label}</span>
              </dt>
              <dd className="font-semibold tabular-nums">{f.value}</dd>
            </div>
          ))}
          {p.agency.isSample ? (
            <div>
              <dt className="sr-only">{t.booking.facts.data}</dt>
              <dd>
                <SampleDataBadge label={t.badges.sampleData} />
              </dd>
            </div>
          ) : null}
        </dl>
        {isDemoMode ? (
          <p className="mt-4 flex max-w-3xl gap-2 rounded-control border border-marigold-400 bg-marigold-100 px-3 py-2 text-sm text-stone-900 sm:text-base">
            <Icon name="info" className="mt-0.5 size-4 sm:size-5" />
            {t.booking.demoNotice}
          </p>
        ) : null}
        <noscript>
          <p className="mt-6 rounded-card border border-brick-600 bg-brick-100 p-4 font-semibold text-brick-700">
            {t.booking.noScript}
          </p>
        </noscript>
      </PageHeader>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-12">
        <BookingFlow
          pkg={p}
          initialDepartureId={departure}
          isReturning={query.step !== undefined}
          isDemo={isDemoMode}
        />
      </div>
    </>
  );
}
