import type { Metadata } from 'next';
import { BookingLookup } from '@/components/booking/BookingLookup';
import { PageHeader } from '@/components/layout/PageHeader';
import { Icon } from '@/components/ui/Icon';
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
    <>
      <PageHeader
        width="narrow"
        eyebrow={t.lookup.eyebrow}
        title={t.lookup.title}
        lead={t.lookup.lead}
        breadcrumbs={{
          label: t.breadcrumbs.label,
          items: [{ label: t.breadcrumbs.home, href: '/' }, { label: t.lookup.title }],
        }}
      >
        {isDemoMode ? (
          <p className="mt-6 flex items-start gap-3 rounded-card border border-marigold-400 bg-marigold-100 px-4 py-3 text-stone-900">
            <Icon name="info" className="mt-0.5 size-5" />
            {t.lookup.demoNotice}
          </p>
        ) : null}
        <noscript>
          <p className="mt-6 rounded-card border border-brick-600 bg-brick-100 p-4 font-semibold text-brick-700">
            {t.booking.noScript}
          </p>
        </noscript>
      </PageHeader>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="rounded-panel border border-stone-200 bg-stone-25 p-6 shadow-soft sm:p-10">
          <BookingLookup initialNumber={initialNumber} />
        </div>
      </div>
    </>
  );
}
