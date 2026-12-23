import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { BookingProgress } from '@/components/booking/flow/BookingProgress';
import { ConfirmingPoller } from '@/components/booking/flow/ConfirmingPoller';
import { TripSummary } from '@/components/booking/flow/TripSummary';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { Icon, type IconName } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import { bookingNumberSchema, slugSchema } from '@/lib/schemas';
import {
  bookingProgress,
  confirmationPath,
  myBookingForPage,
  type BookingProgress as Progress,
} from '@/server/booking/payment';
import { bookingPath, paymentPath } from '@/server/booking/steps';

const t = getDictionary('en').bookingFlow;

export async function generateMetadata({
  searchParams,
}: PageProps<'/booking/[packageSlug]/confirmation'>): Promise<Metadata> {
  const number = bookingNumberSchema.safeParse((await searchParams).booking);
  return {
    title: number.success ? t.result.metaTitle(number.data) : t.title,
    robots: { index: false, follow: false },
  };
}

type Tone = 'good' | 'wait' | 'problem';
const VIEW: Record<
  Progress,
  { text: { title: string; body: string }; tone: Tone; icon: IconName }
> = {
  unpaid: { text: t.result.unpaid, tone: 'wait', icon: 'clock' },
  confirming: { text: t.result.confirming, tone: 'wait', icon: 'clock' },
  failed: { text: t.result.failed, tone: 'problem', icon: 'alert' },
  cancelled: { text: t.result.cancelled, tone: 'problem', icon: 'alert' },
  paid: { text: t.result.paid, tone: 'good', icon: 'check' },
  confirmed: { text: t.result.confirmed, tone: 'good', icon: 'check' },
  cancellation_requested: { text: t.result.cancellationRequested, tone: 'wait', icon: 'clock' },
  booking_cancelled: { text: t.result.bookingCancelled, tone: 'problem', icon: 'x' },
  declined: { text: t.result.declined, tone: 'problem', icon: 'x' },
  expired: { text: t.result.expired, tone: 'problem', icon: 'clock' },
};

const linkClass =
  'font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

export default async function ConfirmationPage({
  params,
  searchParams,
}: PageProps<'/booking/[packageSlug]/confirmation'>) {
  await connection();
  const [{ packageSlug }, query] = await Promise.all([params, searchParams]);
  const slug = slugSchema.safeParse(packageSlug);
  const number = bookingNumberSchema.safeParse(query.booking);
  if (!slug.success || !number.success) notFound();
  const here = confirmationPath(slug.data, number.data);
  const { booking } = await myBookingForPage(number.data, here);
  const realSlug = booking.snapshot.packageSlug;
  if (realSlug !== slug.data) redirect(confirmationPath(realSlug, booking.bookingNumber));

  const progress = bookingProgress(booking);
  const view = VIEW[progress];
  const canPay = booking.status === 'pending_payment' && progress !== 'confirming';
  const settled = progress === 'paid' || progress === 'confirmed';

  return (
    <>
      <PageHeader
        title={t.result.metaTitle(booking.bookingNumber)}
        lead={<p className="font-semibold text-stone-900">{booking.snapshot.packageTitle}</p>}
        breadcrumbs={{
          label: getDictionary('en').breadcrumbs.label,
          parentOnPhones: true,
          items: [
            { label: getDictionary('en').breadcrumbs.home, href: '/' },
            { label: booking.snapshot.packageTitle, href: `/packages/${realSlug}` },
            { label: booking.bookingNumber },
          ],
        }}
      />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="result-title" className="flex flex-col gap-6">
          <BookingProgress current={settled ? 'done' : 'payment'} />
          <Card
            padding={4}
            className={cn(
              'flex flex-col gap-4 border-2 sm:p-6',
              view.tone === 'good' && 'border-pipal-700',
              view.tone === 'wait' && 'border-marigold-600',
              view.tone === 'problem' && 'border-brick-600',
            )}
          >
            <h2
              id="result-title"
              className="flex items-center gap-3 font-display text-2xl font-semibold text-stone-900"
            >
              <Icon
                name={view.icon}
                className={cn(
                  'size-7 shrink-0',
                  view.tone === 'good' && 'text-pipal-700',
                  view.tone === 'wait' && 'text-stone-900',
                  view.tone === 'problem' && 'text-brick-700',
                )}
              />
              {view.text.title}
            </h2>
            <p className="max-w-prose text-stone-900">{view.text.body}</p>
            {booking.amountPaid.amount > 0 ? (
              <p className="font-semibold text-stone-900 tabular-nums">
                {t.result.amountPaid(formatMoney(booking.amountPaid))}
              </p>
            ) : null}
            {progress === 'confirming' ? (
              <>
                <ConfirmingPoller />
                {/* Works with JavaScript off too. */}
                <p>
                  <Link href={here} className={linkClass} prefetch={false}>
                    {t.result.confirming.checkAgain}
                  </Link>
                </p>
              </>
            ) : null}
            {canPay ? (
              <div>
                <ButtonLink
                  href={paymentPath(realSlug, booking.bookingNumber)}
                  size="lg"
                  label={progress === 'unpaid' ? t.result.payNow : t.result.tryAgain}
                />
              </div>
            ) : null}
            {progress === 'expired' ? (
              <div>
                <ButtonLink href={bookingPath(realSlug)} size="lg" label={t.result.bookAgain} />
              </div>
            ) : null}
          </Card>
          <p>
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
