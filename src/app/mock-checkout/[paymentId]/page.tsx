import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { getDictionary } from '@/i18n';
import { formatTime } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { uuidSchema } from '@/lib/schemas';
import { getApi } from '@/server/api';
import { serverEnv } from '@/server/env';

const t = getDictionary('en').bookingFlow.checkout;

export const metadata: Metadata = {
  title: t.metaTitle,
  robots: { index: false, follow: false },
};

/**
 * The test provider's checkout (mock mode only; 404 otherwise). It never asks
 * for card details. "Pay" marks the payment paid the way a verified webhook
 * would; the browser then goes back through /payments/return like a real one.
 */
export default async function MockCheckoutPage({
  params,
}: PageProps<'/mock-checkout/[paymentId]'>) {
  await connection();
  const checkout = getApi().mockCheckout;
  if (serverEnv().apiMode !== 'mock' || !checkout) notFound();
  const id = uuidSchema.safeParse((await params).paymentId);
  if (!id.success) notFound();
  const view = await checkout.get(id.data);
  if (!view) notFound();
  const open = view.status === 'initiated' || view.status === 'pending';
  const back = `/payments/return?${new URLSearchParams({
    payment: view.paymentId,
    booking: view.bookingNumber,
  }).toString()}`;

  return (
    <main id="main" className="min-h-dvh bg-stone-100 px-4 py-8 sm:py-16">
      <div className="mx-auto flex max-w-lg flex-col gap-6">
        <p
          role="note"
          className="rounded-control border-2 border-marigold-600 bg-marigold-100 px-4 py-3 text-center font-semibold text-stone-900"
        >
          {t.testOnly}
        </p>
        <Card padding={4} className="flex flex-col gap-5 sm:p-8">
          <h1 className="font-display text-3xl font-semibold text-stone-900">{t.title}</h1>
          <p className="text-stone-700">{t.lead}</p>
          <dl className="divide-y divide-stone-200">
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-stone-700">{t.trip}</dt>
              <dd className="text-right font-semibold">{view.packageTitle}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-stone-700">{t.bookingNumber}</dt>
              <dd className="font-semibold tabular-nums">{view.bookingNumber}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-stone-700">{t.amount}</dt>
              <dd className="text-xl font-semibold tabular-nums">{formatMoney(view.amount)}</dd>
            </div>
          </dl>
          {open ? (
            <form
              method="post"
              action={`/mock-checkout/${view.paymentId}/complete`}
              className="flex flex-col gap-4"
            >
              <p className="text-sm text-stone-700">{t.expires(formatTime(view.expiresAt))}</p>
              <fieldset className="flex flex-col gap-3">
                <legend className="mb-3 font-semibold text-stone-900">{t.choose}</legend>
                <Button type="submit" name="outcome" value="paid" size="lg" label={t.pay} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <Button
                    type="submit"
                    name="outcome"
                    value="failed"
                    variant="secondary"
                    label={t.fail}
                  />
                  <Button
                    type="submit"
                    name="outcome"
                    value="cancelled"
                    variant="secondary"
                    label={t.cancel}
                  />
                  <Button
                    type="submit"
                    name="outcome"
                    value="pending"
                    variant="secondary"
                    label={t.pending}
                  />
                </div>
              </fieldset>
            </form>
          ) : (
            <>
              <p role="status" className="font-semibold text-stone-900">
                {t.finished}
              </p>
              <p>
                <Link
                  href={back}
                  prefetch={false}
                  className="font-semibold text-pipal-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                >
                  {t.back}
                </Link>
              </p>
            </>
          )}
        </Card>
      </div>
    </main>
  );
}
