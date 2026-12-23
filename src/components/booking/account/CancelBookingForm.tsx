'use client';

import { useActionState } from 'react';
import { cancelBookingAction } from '@/app/(site)/(auth)/account/bookings/[bookingNumber]/actions';
import { StepAlert } from '@/components/booking/flow/StepAlert';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { idleBookingAction } from '@/lib/booking-form';

/** Cancel an unpaid booking. A tick box makes the click deliberate; the server checks it too. */
export function CancelBookingForm({ bookingNumber }: { bookingNumber: string }) {
  const t = getDictionary('en').bookingFlow.mine;
  const [state, action, pending] = useActionState(cancelBookingAction, idleBookingAction);
  const error = state.status === 'error' ? state : null;
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="booking" value={bookingNumber} />
      {error?.message ? <StepAlert message={error.message} focusKey={error.at} /> : null}
      <label className="flex min-h-11 items-center gap-3 text-stone-900">
        <input
          type="checkbox"
          name="confirm"
          value="yes"
          required
          aria-invalid={error?.fieldError ? true : undefined}
          aria-describedby={error?.fieldError ? 'cancel-confirm-error' : undefined}
          className="size-5 shrink-0 accent-brick-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
        />
        {t.cancel.confirm}
      </label>
      {error?.fieldError ? (
        <p id="cancel-confirm-error" className="text-sm font-semibold text-brick-700">
          {error.fieldError}
        </p>
      ) : null}
      <div>
        <Button
          type="submit"
          variant="secondary"
          label={pending ? t.cancel.working : t.cancel.button}
          isLoading={pending}
          isDisabled={pending}
        />
      </div>
    </form>
  );
}
