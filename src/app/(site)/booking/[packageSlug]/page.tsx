import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { BookingProgress } from '@/components/booking/flow/BookingProgress';
import { ConfirmForm } from '@/components/booking/flow/ConfirmForm';
import { DateStepForm } from '@/components/booking/flow/DateStepForm';
import { DetailsStepForm } from '@/components/booking/flow/DetailsStepForm';
import { StepAlert } from '@/components/booking/flow/StepAlert';
import { StepHeading } from '@/components/booking/flow/StepHeading';
import { TripSummary } from '@/components/booking/flow/TripSummary';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { getDictionary } from '@/i18n';
import { parseNotice, parseStep, type BookingNotice } from '@/lib/booking-form';
import { countryName, countryOptions } from '@/lib/countries';
import { formatDate, formatTime } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { slugSchema, uuidSchema } from '@/lib/schemas';
import { readDraft } from '@/server/booking/draft';
import { dateOptions, livePackage, paymentPath } from '@/server/booking/steps';
import { serverEnv } from '@/server/env';
import { requireVisitor } from '@/server/session/visitor';

const t = getDictionary('en').bookingFlow;

export async function generateMetadata({
  params,
}: PageProps<'/booking/[packageSlug]'>): Promise<Metadata> {
  const { packageSlug } = await params;
  const pkg = await livePackage(packageSlug);
  return {
    title: pkg ? t.metaTitle(pkg.title) : t.title,
    robots: { index: false, follow: false },
  };
}

const INFO_NOTICES: ReadonlySet<BookingNotice> = new Set(['renewed', 'stale']);
const linkClass =
  'font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

export default async function BookingPage({
  params,
  searchParams,
}: PageProps<'/booking/[packageSlug]'>) {
  await connection();
  const [{ packageSlug }, query] = await Promise.all([params, searchParams]);
  const slug = slugSchema.safeParse(packageSlug);
  if (!slug.success) notFound();
  const linked = uuidSchema.safeParse(query.departure);
  const here = `/booking/${slug.data}`;
  const { visitor } = await requireVisitor(
    linked.success ? `${here}?departure=${linked.data}` : here,
  );
  const pkg = await livePackage(slug.data);
  if (!pkg) notFound();

  const draft = await readDraft(visitor.id, slug.data);
  let step = parseStep(query.step);
  let notice = parseNotice(query.notice);
  if (step !== 'date' && !draft) {
    step = 'date';
    notice ??= 'expired';
  }
  if (step === 'review' && !draft?.traveller) step = 'details';
  const arrived = step !== 'date' || notice !== null;

  const options = dateOptions(pkg);
  const bookable = options.filter((o) => !o.blocked);
  const pick = (id: string | undefined) => bookable.find((o) => o.id === id);
  const chosen = pick(linked.success ? linked.data : undefined) ?? pick(draft?.quote.departureId);
  const quote = step === 'date' ? null : (draft?.quote ?? null);
  const stepTitle = { date: t.date.title, details: t.details.title, review: t.review.title }[step];

  return (
    <>
      <PageHeader
        title={t.title}
        lead={<p className="font-semibold text-stone-900">{pkg.title}</p>}
        breadcrumbs={{
          label: getDictionary('en').breadcrumbs.label,
          parentOnPhones: true,
          items: [
            { label: getDictionary('en').breadcrumbs.home, href: '/' },
            { label: getDictionary('en').packages.title, href: '/packages' },
            { label: pkg.title, href: `/packages/${pkg.slug}` },
            { label: t.title },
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
        <section aria-labelledby="step-title" className="flex flex-col gap-6">
          <BookingProgress current={step} />
          <StepHeading id="step-title" moveFocus={arrived}>
            {stepTitle}
          </StepHeading>
          {notice ? (
            <StepAlert
              message={t.notices[notice]}
              tone={INFO_NOTICES.has(notice) ? 'info' : 'error'}
            />
          ) : null}

          {step === 'date' ? (
            bookable.length === 0 ? (
              <Card padding={4} className="sm:p-6">
                <p className="text-stone-900">{t.date.none}</p>
                <p className="mt-3">
                  <Link href={`/packages/${pkg.slug}`} className={linkClass}>
                    {pkg.title}
                  </Link>
                </p>
              </Card>
            ) : (
              <DateStepForm
                slug={pkg.slug}
                packageId={pkg.id}
                choices={options.map((o) => ({
                  id: o.id,
                  label: formatDate(o.startDate),
                  seatsText: t.date.seatsLeft(o.seatsLeft),
                  ...(o.blocked ? { blockedText: t.date.reasons[o.blocked] } : {}),
                }))}
                initialDeparture={chosen?.id ?? null}
                initialPeople={Math.max(draft?.quote.people ?? 1, chosen?.smallest ?? 1)}
                groupMin={pkg.groupSize.min}
                groupMax={pkg.groupSize.max}
              />
            )
          ) : null}

          {step === 'details' && draft ? (
            <>
              <p className="max-w-prose text-stone-700">{t.details.lead}</p>
              <DetailsStepForm
                slug={pkg.slug}
                countries={countryOptions()}
                initial={{
                  fullName: draft.traveller?.fullName ?? visitor.fullName,
                  email: draft.traveller?.email ?? visitor.email,
                  phone: draft.traveller?.phone ?? visitor.phone,
                  country: draft.traveller?.country ?? visitor.country,
                  note: draft.note ?? '',
                }}
              />
            </>
          ) : null}

          {step === 'review' && draft?.traveller ? (
            <>
              <p className="max-w-prose text-stone-700">{t.review.lead}</p>
              <Card padding={4} className="sm:p-6">
                <dl className="divide-y divide-stone-200">
                  {[
                    { label: t.review.package, value: pkg.title },
                    {
                      label: t.review.date,
                      value: formatDate(
                        options.find((o) => o.id === draft.quote.departureId)?.startDate ?? '',
                      ),
                      change: { href: here, what: t.review.date },
                    },
                    {
                      label: t.review.people,
                      value: String(draft.quote.people),
                      change: { href: here, what: t.review.people },
                    },
                    { label: t.review.perPerson, value: formatMoney(draft.quote.pricePerPerson) },
                    {
                      label: t.review.traveller,
                      value: `${draft.traveller.fullName}, ${draft.traveller.email}, ${draft.traveller.phone}, ${countryName(draft.traveller.country)}`,
                      change: { href: `${here}?step=details`, what: t.review.traveller },
                    },
                    ...(draft.note ? [{ label: t.review.note, value: draft.note }] : []),
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-4"
                    >
                      <dt className="text-stone-700 sm:w-40 sm:shrink-0">{row.label}</dt>
                      <dd className="flex-1 font-semibold break-words text-stone-900 tabular-nums">
                        {row.value}
                      </dd>
                      {'change' in row && row.change ? (
                        <dd>
                          <Link
                            href={row.change.href}
                            aria-label={t.review.changeWhat(row.change.what)}
                            className={linkClass}
                          >
                            {t.review.change}
                          </Link>
                        </dd>
                      ) : null}
                    </div>
                  ))}
                  <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:gap-4">
                    <dt className="text-lg font-semibold text-stone-900 sm:w-40 sm:shrink-0">
                      {t.review.total}
                    </dt>
                    <dd className="text-2xl font-semibold text-stone-900 tabular-nums">
                      {formatMoney(draft.quote.total)}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2 text-sm text-stone-700">{t.review.serverPrice}</p>
              </Card>
              {draft.bookingNumber ? (
                <Card padding={4} className="flex flex-col gap-4 sm:p-6">
                  <p className="font-semibold text-stone-900">
                    {t.review.alreadyBooked(draft.bookingNumber)}
                  </p>
                  <div>
                    <ButtonLink
                      href={paymentPath(pkg.slug, draft.bookingNumber)}
                      size="lg"
                      label={t.review.toPayment}
                    />
                  </div>
                </Card>
              ) : (
                <ConfirmForm
                  slug={pkg.slug}
                  quoteId={draft.quote.id}
                  expiresAt={draft.quote.expiresAt}
                  heldUntil={t.review.heldUntil(formatTime(draft.quote.expiresAt))}
                />
              )}
            </>
          ) : null}
        </section>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <TripSummary
            packageTitle={pkg.title}
            departureDate={
              quote ? (options.find((o) => o.id === quote.departureId)?.startDate ?? null) : null
            }
            people={quote?.people ?? null}
            total={quote?.total ?? null}
          />
        </aside>
      </div>
    </>
  );
}
