import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { BookingProgress } from '@/components/booking/flow/BookingProgress';
import { PayForm } from '@/components/booking/flow/PayForm';
import { StepAlert } from '@/components/booking/flow/StepAlert';
import { TripSummary } from '@/components/booking/flow/TripSummary';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { formatTime } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { bookingNumberSchema, slugSchema } from '@/lib/schemas';
import { bookingProgress, confirmationPath, myBookingForPage } from '@/server/booking/payment';
import { paymentPath } from '@/server/booking/steps';
import { serverEnv } from '@/server/env';

const t = getDictionary('en').bookingFlow;

export async function generateMetadata({
  searchParams,
}: PageProps<'/booking/[packageSlug]/pay'>): Promise<Metadata> {
  const number = bookingNumberSchema.safeParse((await searchParams).booking);
  return {
    title: number.success ? t.pay.metaTitle(number.data) : t.pay.title,
    robots: { index: false, follow: false },
  };
}

const linkClass =
  'font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

export default async function PayPage({
  params,
  searchParams,
}: PageProps<'/booking/[packageSlug]/pay'>) {
  await connection();
  const [{ packageSlug }, query] = await Promise.all([params, searchParams]);
  const slug = slugSchema.safeParse(packageSlug);
  const number = bookingNumberSchema.safeParse(query.booking);
  if (!slug.success || !number.success) notFound();
  const { booking } = await myBookingForPage(number.data, paymentPath(slug.data, number.data));
  const realSlug = booking.snapshot.packageSlug;
  if (realSlug !== slug.data) redirect(paymentPath(realSlug, booking.bookingNumber));
  // Paid, being confirmed, cancelled or expired: the confirmation page says which.
  if (booking.status !== 'pending_payment') {
    redirect(confirmationPath(realSlug, booking.bookingNumber));
  }
  const progress = bookingProgress(booking);
  // The provider is still deciding: paying again could charge twice. A checkout
  // left open (initiated) is resumed by the same Pay button instead.
  if (booking.payments.at(-1)?.status === 'pending') {
    redirect(confirmationPath(realSlug, booking.bookingNumber));
  }

  return (
    <>
      <PageHeader
        title={t.pay.title}
        lead={<p className="text-stone-900">{t.pay.lead(booking.bookingNumber)}</p>}
        breadcrumbs={{
          label: getDictionary('en').breadcrumbs.label,
          parentOnPhones: true,
          items: [
            { label: getDictionary('en').breadcrumbs.home, href: '/' },
            { label: booking.snapshot.packageTitle, href: `/packages/${realSlug}` },
            { label: t.pay.title },
          ],
        }}
      >
        {serverEnv().apiMode === 'mock' ? (
          <p className="mt-4 max-w-3xl rounded-control border border-marigold-400 bg-marigold-100 px-3 py-2 text-sm text-stone-900 sm:text-base">
            {t.testMode}
          </p>
        ) : null}
      </PageHeader>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="pay-title" className="flex flex-col gap-6">
          <BookingProgress current="payment" />
          <h2
            id="pay-title"
            className="font-display text-2xl font-semibold text-stone-900 sm:text-3xl"
          >
            {t.pay.total}: <span className="tabular-nums">{formatMoney(booking.total)}</span>
          </h2>
          {progress === 'failed' ? <StepAlert message={t.pay.lastFailed} /> : null}
          {progress === 'cancelled' ? (
            <StepAlert message={t.pay.lastCancelled} tone="info" />
          ) : null}
          <Card padding={4} className="flex flex-col gap-4 sm:p-6">
            <dl className="divide-y divide-stone-200">
              <div className="flex flex-col gap-1 py-2 sm:flex-row sm:gap-4">
                <dt className="text-stone-700 sm:w-40">{t.pay.bookingNumber}</dt>
                <dd className="font-semibold tabular-nums">{booking.bookingNumber}</dd>
              </div>
              <div className="flex flex-col gap-1 py-2 sm:flex-row sm:gap-4">
                <dt className="text-stone-700 sm:w-40">{t.pay.traveller}</dt>
                <dd className="font-semibold break-words">{booking.leadTraveller.fullName}</dd>
              </div>
            </dl>
            {booking.holdExpiresAt ? (
              <p className="flex items-center gap-2 text-stone-900">
                <Icon name="clock" className="size-5 shrink-0 text-pipal-700" />
                {t.pay.heldUntil(formatTime(booking.holdExpiresAt))}
              </p>
            ) : null}
            <p className="flex items-start gap-2 text-stone-900">
              <Icon name="lock" className="mt-0.5 size-5 shrink-0 text-pipal-700" />
              {t.pay.provider}
            </p>
            <PayForm
              slug={realSlug}
              bookingNumber={booking.bookingNumber}
              label={t.pay.button(formatMoney(booking.total))}
            />
          </Card>
          <p className="text-stone-700">
            {t.pay.cancelLater}{' '}
            <Link href="/account/bookings" className={linkClass}>
              {t.result.myBookings}
            </Link>
          </p>
        </section>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <TripSummary
            packageTitle={booking.snapshot.packageTitle}
            departureDate={booking.snapshot.departureDate}
            people={booking.people}
            total={booking.total}
          />
        </aside>
      </div>
    </>
  );
}
