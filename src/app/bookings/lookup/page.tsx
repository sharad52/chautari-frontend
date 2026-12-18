import type { Metadata } from 'next';
import { BookingLookup } from '@/components/booking/BookingLookup';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { getDictionary } from '@/i18n';
import { isDemoMode } from '@/lib/api';
import { bookingNumberPattern } from '@/lib/validation/booking';

const t = getDictionary('en');

export const metadata: Metadata = {
  title: t.lookup.metaTitle,
  robots: { index: false, follow: false },
};

export default async function LookupPage({ searchParams }: PageProps<'/bookings/lookup'>) {
  const { number } = await searchParams;
  const candidate = typeof number === 'string' ? number.trim().toUpperCase() : '';
  const initialNumber = bookingNumberPattern.test(candidate) ? candidate : '';

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <Breadcrumbs
        label={t.breadcrumbs.label}
        items={[{ label: t.breadcrumbs.home, href: '/' }, { label: t.lookup.title }]}
      />
      <h1 className="mt-4 font-display text-4xl font-semibold">{t.lookup.title}</h1>
      <p className="mt-2 text-lg text-stone-700">{t.lookup.lead}</p>
      {isDemoMode ? (
        <p className="mt-4 rounded-card border border-marigold-400 bg-marigold-100 px-4 py-3 text-stone-900">
          {t.lookup.demoNotice}
        </p>
      ) : null}
      <noscript>
        <p className="mt-4 rounded-card border border-brick-600 bg-brick-100 p-4 font-semibold text-brick-700">
          {t.booking.noScript}
        </p>
      </noscript>
      <div className="mt-8">
        <BookingLookup initialNumber={initialNumber} />
      </div>
    </div>
  );
}
