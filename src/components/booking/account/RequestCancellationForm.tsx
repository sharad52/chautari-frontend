'use client';

import { useActionState, useState } from 'react';
import { requestCancellationAction } from '@/app/(site)/(auth)/account/bookings/[bookingNumber]/actions';
import { StepAlert } from '@/components/booking/flow/StepAlert';
import { Button } from '@/components/ui/Button';
import { controlStyles, labelStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import { idleBookingAction } from '@/lib/booking-form';
import { cn } from '@/lib/cn';

/** Ask the agency to cancel a confirmed trip, with a reason. */
export function RequestCancellationForm({ bookingNumber }: { bookingNumber: string }) {
  const t = getDictionary('en').bookingFlow.mine;
  const [state, action, pending] = useActionState(requestCancellationAction, idleBookingAction);
  const [reason, setReason] = useState('');
  const [seen, setSeen] = useState(0);
  const error = state.status === 'error' ? state : null;
  if (error && error.at !== seen) {
    setSeen(error.at);
    if (error.reason !== undefined) setReason(error.reason);
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="booking" value={bookingNumber} />
      {error?.message ? <StepAlert message={error.message} focusKey={error.at} /> : null}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="cancel-reason" className={labelStyles}>
          {t.request.reason}
        </label>
        <textarea
          id="cancel-reason"
          name="reason"
          rows={4}
          maxLength={500}
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          aria-invalid={error?.fieldError ? true : undefined}
          aria-describedby={cn('cancel-reason-hint', error?.fieldError && 'cancel-reason-error')}
          className={cn(controlStyles, 'min-h-28')}
        />
        <p id="cancel-reason-hint" className="text-sm text-stone-700">
          {t.request.reasonHint}
        </p>
        {error?.fieldError ? (
          <p id="cancel-reason-error" className="text-sm font-semibold text-brick-700">
            {error.fieldError}
          </p>
        ) : null}
      </div>
      <div>
        <Button
          type="submit"
          variant="secondary"
          label={pending ? t.request.working : t.request.button}
          isLoading={pending}
          isDisabled={pending}
        />
      </div>
    </form>
  );
}
