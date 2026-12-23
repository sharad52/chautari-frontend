import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { CancelBookingForm } from '@/components/booking/account/CancelBookingForm';
import { RequestCancellationForm } from '@/components/booking/account/RequestCancellationForm';
import { BookingStatusBadge } from '@/components/booking/BookingStatusBadge';
import { CopyNumberButton } from '@/components/booking/CopyNumberButton';
import { StepAlert } from '@/components/booking/flow/StepAlert';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { getDictionary } from '@/i18n';
import { countryName } from '@/lib/countries';
import { formatDate, formatTime, formatTimestamp } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { bookingNumberSchema } from '@/lib/schemas';
import { MY_BOOKINGS, myBookingPath } from '@/server/booking/account';
import { bookingProgress, confirmationPath, myBookingForPage } from '@/server/booking/payment';
import { paymentPath } from '@/server/booking/steps';

const d = getDictionary('en');
const t = d.bookingFlow.mine;

export async function generateMetadata({
  params,
}: PageProps<'/account/bookings/[bookingNumber]'>): Promise<Metadata> {
  const number = bookingNumberSchema.safeParse((await params).bookingNumber);
  return {
    title: number.success ? t.detailMeta(number.data) : t.metaTitle,
    robots: { index: false, follow: false },
  };
}

const linkClass =
  'font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

export default async function MyBookingPage({
  params,
  searchParams,
}: PageProps<'/account/bookings/[bookingNumber]'>) {
  await connection();
  const [{ bookingNumber }, query] = await Promise.all([params, searchParams]);
  // Another visitor's booking and an unknown number end in the same 404.
  const { booking: b } = await myBookingForPage(bookingNumber, myBookingPath(bookingNumber));
  const done = query.done === 'cancelled' || query.done === 'requested' ? query.done : null;
  const progress = bookingProgress(b);
  const slug = b.snapshot.packageSlug;

  const rows: Array<{ label: string; value: string }> = [
    { label: t.trip, value: b.snapshot.packageTitle },
    { label: t.departure, value: formatDate(b.snapshot.departureDate) },
    { label: t.people, value: String(b.people) },
    { label: t.perPerson, value: formatMoney(b.snapshot.pricePerPerson) },
    { label: t.total, value: formatMoney(b.total) },
    { label: t.paid, value: formatMoney(b.amountPaid) },
    {
      label: t.traveller,
      value: `${b.leadTraveller.fullName}, ${b.leadTraveller.email}, ${b.leadTraveller.phone}, ${countryName(b.leadTraveller.country)}`,
    },
    ...(b.note ? [{ label: t.note, value: b.note }] : []),
    { label: t.booked, value: formatTimestamp(b.createdAt) },
  ];

  return (
    <>
      <PageHeader
        title={t.detailMeta(b.bookingNumber)}
        lead={<p className="font-semibold text-stone-900">{b.snapshot.packageTitle}</p>}
        breadcrumbs={{
          label: d.breadcrumbs.label,
          parentOnPhones: true,
          items: [
            { label: d.breadcrumbs.home, href: '/' },
            { label: t.title, href: MY_BOOKINGS },
            { label: b.bookingNumber },
          ],
        }}
      />
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
        {done ? <StepAlert message={t.done[done]} tone="info" /> : null}

        <Card padding={4} className="flex flex-col gap-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold text-stone-900">
              {d.bookingFlow.result.bookingNumber(b.bookingNumber)}
            </h2>
            <BookingStatusBadge status={b.status} />
          </div>
          <CopyNumberButton value={b.bookingNumber} />
          <dl className="divide-y divide-stone-200">
            {rows.map((row) => (
              <div key={row.label} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-4">
                <dt className="text-stone-700 sm:w-40 sm:shrink-0">{row.label}</dt>
                <dd className="font-semibold break-words text-stone-900 tabular-nums">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </Card>

        {b.status === 'pending_payment' ? (
          <Card padding={4} className="flex flex-col gap-4 sm:p-6">
            {b.holdExpiresAt ? (
              <p className="text-stone-900">{t.heldUntil(formatTime(b.holdExpiresAt))}</p>
            ) : null}
            <div>
              {progress === 'confirming' ? (
                <ButtonLink
                  href={confirmationPath(slug, b.bookingNumber)}
                  label={d.bookingFlow.result.confirming.title}
                />
              ) : (
                <ButtonLink
                  href={paymentPath(slug, b.bookingNumber)}
                  size="lg"
                  label={d.bookingFlow.result.payNow}
                />
              )}
            </div>
          </Card>
        ) : null}

        <section aria-labelledby="payments-title" className="flex flex-col gap-3">
          <h2 id="payments-title" className="font-display text-xl font-semibold text-stone-900">
            {t.payments}
          </h2>
          {b.payments.length === 0 ? (
            <p className="text-stone-700">{t.noPayments}</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {b.payments.map((p) => (
                <li key={p.id} className="tabular-nums text-stone-900">
                  {formatMoney(p.amount)}: {d.bookingFlow.paymentStatus[p.status]}
                  {p.verifiedAt ? ` (${formatTimestamp(p.verifiedAt)})` : ''}
                </li>
              ))}
            </ul>
          )}
        </section>

        {b.status === 'pending_payment' && progress !== 'confirming' ? (
          <section
            aria-labelledby="cancel-title"
            className="flex flex-col gap-3 border-t border-stone-200 pt-6"
          >
            <h2 id="cancel-title" className="font-display text-xl font-semibold text-stone-900">
              {t.cancel.title}
            </h2>
            <p className="max-w-prose text-stone-700">{t.cancel.body}</p>
            <CancelBookingForm bookingNumber={b.bookingNumber} />
          </section>
        ) : null}

        {b.status === 'confirmed' ? (
          <section
            aria-labelledby="request-title"
            className="flex flex-col gap-3 border-t border-stone-200 pt-6"
          >
            <h2 id="request-title" className="font-display text-xl font-semibold text-stone-900">
              {t.request.title}
            </h2>
            <p className="max-w-prose text-stone-700">{t.request.body}</p>
            <RequestCancellationForm bookingNumber={b.bookingNumber} />
          </section>
        ) : null}

        {b.status === 'pending_confirmation' ? (
          <p className="max-w-prose border-t border-stone-200 pt-6 text-stone-900">
            {t.contactAgency}{' '}
            <Link href="/contact" className={linkClass}>
              {d.nav.contact.label}
            </Link>
          </p>
        ) : null}

        {b.status === 'cancellation_requested' && b.cancellationRequest ? (
          <Card padding={4} className="flex flex-col gap-2 sm:p-6">
            <p className="font-semibold text-stone-900">
              {t.requested(formatTimestamp(b.cancellationRequest.requestedAt))}
            </p>
            <p className="text-stone-700">
              {t.requestedReason}:{' '}
              <span className="break-words">{b.cancellationRequest.reason}</span>
            </p>
          </Card>
        ) : null}

        <p>
          <Link href={MY_BOOKINGS} className={linkClass}>
            {t.back}
          </Link>
        </p>
      </div>
    </>
  );
}
