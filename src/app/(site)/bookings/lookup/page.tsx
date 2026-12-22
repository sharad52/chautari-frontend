import type { Metadata } from 'next';
import { BookingLookup } from '@/components/booking/BookingLookup';
import { PageHeader } from '@/components/layout/PageHeader';
import { Icon } from '@/components/ui/Icon';
import { Banner } from '@astryxdesign/core/Banner';
import { Card } from '@/components/ui/Card';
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
          <Banner
            status="warning"
            icon={<Icon name="info" className="size-5" />}
            title={t.lookup.demoNotice}
            className="mt-6"
          />
        ) : null}
        <noscript>
          <p className="mt-6 rounded-card border border-brick-600 bg-brick-100 p-4 font-semibold text-brick-700">
            {t.booking.noScript}
          </p>
        </noscript>
      </PageHeader>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <Card padding={8}>
          <BookingLookup initialNumber={initialNumber} />
        </Card>
      </div>
    </>
  );
}
