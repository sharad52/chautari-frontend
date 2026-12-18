import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BookingFlow } from '@/components/booking/BookingFlow';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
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
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <Breadcrumbs
        label={t.breadcrumbs.label}
        items={[
          { label: t.breadcrumbs.home, href: '/' },
          { label: p.destination.name, href: `/destinations/${p.destination.slug}` },
          { label: p.title, href: `/packages/${p.slug}` },
          { label: t.booking.title },
        ]}
      />
      <h1 className="mt-4 font-display text-4xl font-semibold">{t.booking.title}</h1>
      <p className="mt-2 text-lg text-stone-700">
        {p.title} · {p.agency.name}
      </p>
      {isDemoMode ? (
        <p className="mt-4 rounded-card border border-marigold-400 bg-marigold-100 px-4 py-3 text-stone-900">
          {t.booking.demoNotice}
        </p>
      ) : null}
      <noscript>
        <p className="mt-4 rounded-card border border-brick-600 bg-brick-100 p-4 font-semibold text-brick-700">
          {t.booking.noScript}
        </p>
      </noscript>
      <div className="mt-8">
        <BookingFlow pkg={p} initialDepartureId={departure} isDemo={isDemoMode} />
      </div>
    </div>
  );
}
