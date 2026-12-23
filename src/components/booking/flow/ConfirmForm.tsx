'use client';

import { useActionState, useEffect, useState } from 'react';
import { confirmAction } from '@/app/(site)/booking/[packageSlug]/actions';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { idleStep } from '@/lib/booking-form';
import { StepAlert } from './StepAlert';

export type ConfirmFormProps = {
  slug: string;
  /** The quote this page shows: the server refuses the booking if it holds another. */
  quoteId: string;
  expiresAt: string;
  /** 'Price held until 14:32 (Nepal time).', made on the server. */
  heldUntil: string;
};

/** Seconds until the deadline, every second. 0 when passed; null before the first tick. */
function useSecondsLeft(deadline: string): number | null {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const end = Date.parse(deadline);
    const tick = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [deadline]);
  return left;
}

/**
 * Step 3's button. The countdown is only a guide: when the hold has ended
 * the server gets a fresh price and shows it before anything is booked.
 */
export function ConfirmForm({ slug, quoteId, expiresAt, heldUntil }: ConfirmFormProps) {
  const t = getDictionary('en').bookingFlow;
  const [state, action, pending] = useActionState(confirmAction, idleStep);
  const left = useSecondsLeft(expiresAt);
  const over = left === 0;

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="quoteId" value={quoteId} />
      {state.status === 'error' && state.message ? (
        <StepAlert message={state.message} focusKey={state.at} />
      ) : null}
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-stone-900">
        <Icon name="clock" className="size-5 text-pipal-700" />
        <span>{heldUntil}</span>
        {left !== null && !over ? (
          <span className="font-semibold tabular-nums" aria-hidden="true">
            {t.review.heldLeft(Math.floor(left / 60), left % 60)}
          </span>
        ) : null}
      </p>
      {/* Announced once, when the hold ends; the ticking clock is not read out. */}
      <p role="status" className={over ? 'font-semibold text-stone-900' : 'sr-only'}>
        {over ? t.review.heldOver : ''}
      </p>
      <div>
        <Button
          type="submit"
          size="lg"
          label={pending ? t.review.working : t.review.confirm}
          isLoading={pending}
          isDisabled={pending}
        />
      </div>
    </form>
  );
}
