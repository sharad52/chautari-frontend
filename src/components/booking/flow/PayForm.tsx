'use client';

import { useActionState } from 'react';
import { payAction } from '@/app/(site)/booking/[packageSlug]/pay/actions';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { idleStep } from '@/lib/booking-form';
import { StepAlert } from './StepAlert';

export type PayFormProps = {
  slug: string;
  bookingNumber: string;
  /** 'Pay NPR 124,000', made on the server from the booking's stored total. */
  label: string;
};

/**
 * Sends the visitor to the provider's checkout. The button locks while
 * sending, for comfort only: the server's idempotency key is what stops a
 * second checkout.
 */
export function PayForm({ slug, bookingNumber, label }: PayFormProps) {
  const t = getDictionary('en').bookingFlow.pay;
  const [state, action, pending] = useActionState(payAction, idleStep);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="booking" value={bookingNumber} />
      {state.status === 'error' && state.message ? (
        <StepAlert message={state.message} focusKey={state.at} />
      ) : null}
      <div>
        <Button
          type="submit"
          size="lg"
          label={pending ? t.working : label}
          isLoading={pending}
          isDisabled={pending}
        />
      </div>
    </form>
  );
}
