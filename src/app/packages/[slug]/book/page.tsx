import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BookingFlow } from '@/components/booking/BookingFlow';
import { PageHeader } from '@/components/layout/PageHeader';
import { Icon } from '@/components/ui/Icon';
import { Banner } from '@astryxdesign/core/Banner';
import { getDictionary } from '@/i18n';
import { getApi, isDemoMode } from '@/lib/api';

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
  const departure = typeof query.departure === 'string' ? query.departure : undefined;

  return (
    <>
      <PageHeader
        eyebrow={`${p.title} · ${p.agency.name}`}
        title={t.booking.title}
        breadcrumbs={{
          label: t.breadcrumbs.label,
          items: [
            { label: t.breadcrumbs.home, href: '/' },
            { label: p.destination.name, href: `/destinations/${p.destination.slug}` },
            { label: p.title, href: `/packages/${p.slug}` },
            { label: t.booking.title },
          ],
        }}
      >
        {isDemoMode ? (
          <Banner
            status="warning"
            icon={<Icon name="info" className="size-5" />}
            title={t.booking.demoNotice}
            className="mt-6 max-w-3xl"
          />
        ) : null}
        <noscript>
          <p className="mt-6 rounded-card border border-brick-600 bg-brick-100 p-4 font-semibold text-brick-700">
            {t.booking.noScript}
          </p>
        </noscript>
      </PageHeader>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <BookingFlow pkg={p} initialDepartureId={departure} isDemo={isDemoMode} />
      </div>
    </>
  );
}
