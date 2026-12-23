'use client';

import { useActionState, useRef, useState } from 'react';
import { changeBookingStatusAction } from '@/app/admin/(panel)/bookings/actions';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { ReauthDialog } from '@/components/admin/ReauthDialog';
import { StepAlert } from '@/components/booking/flow/StepAlert';
import { Button } from '@/components/ui/Button';
import { controlStyles, labelStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import { idleSales } from '@/lib/admin/sales-state';
import { cn } from '@/lib/cn';
import type { BookingStatus } from '@/lib/schemas';

export type BookingMovesProps = {
  id: string;
  version: number;
  bookingNumber: string;
  allowed: BookingStatus[];
  /** Paid money is involved: declining or cancelling needs a refund at the provider. */
  isPaid: boolean;
};

const ENDING: ReadonlySet<BookingStatus> = new Set(['declined', 'cancelled']);

/**
 * One button per move the backend allows from this status. Each asks first;
 * a move that needs the password again opens the re-auth dialog and then
 * sends the same change.
 */
export function BookingMoves({ id, version, bookingNumber, allowed, isPaid }: BookingMovesProps) {
  const t = getDictionary('en').admin.bookings.moves;
  const [state, action, pending] = useActionState(changeBookingStatusAction, idleSales);
  const [to, setTo] = useState<BookingStatus | null>(null);
  const [asking, setAsking] = useState(false);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [seen, setSeen] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const answerAt = state.status === 'idle' ? 0 : state.at;
  if (answerAt !== seen) {
    setSeen(answerAt);
    if (state.status === 'reauth') setReauthOpen(true);
  }

  if (allowed.length === 0) {
    return (
      <>
        {state.status === 'saved' ? (
          <StepAlert message={state.message} tone="info" focusKey={state.at} />
        ) : null}
        <p className="text-stone-700">{t.none}</p>
      </>
    );
  }

  const label = to ? t.to[to] : '';
  // The dialogs sit outside the form: the re-auth dialog has a form of its own.
  return (
    <>
      <form ref={form} action={action} className="flex flex-col gap-5">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="version" value={version} />
        <input type="hidden" name="to" value={to ?? ''} />
        {state.status === 'error' ? (
          <StepAlert message={state.message} focusKey={state.at} />
        ) : null}
        {state.status === 'saved' ? (
          <StepAlert message={state.message} tone="info" focusKey={state.at} />
        ) : null}
        {isPaid && allowed.some((s) => ENDING.has(s)) ? (
          <p className="rounded-control border border-marigold-600 bg-marigold-100 p-3 text-stone-900">
            {t.refundNote}
          </p>
        ) : null}
        <div className="flex max-w-xl flex-col gap-1.5">
          <label htmlFor="move-reason" className={labelStyles}>
            {t.reason}
          </label>
          <textarea
            id="move-reason"
            name="reason"
            rows={3}
            maxLength={500}
            aria-describedby="move-reason-hint"
            className={cn(controlStyles, 'min-h-24')}
          />
          <p id="move-reason-hint" className="text-sm text-stone-700">
            {t.reasonHint}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {allowed.map((s) => (
            <Button
              key={s}
              type="button"
              variant={ENDING.has(s) ? 'secondary' : 'primary'}
              label={t.to[s]}
              isDisabled={pending}
              onClick={() => {
                setTo(s);
                setAsking(true);
              }}
            />
          ))}
        </div>
      </form>
      <ConfirmDialog
        isOpen={asking}
        onOpenChange={setAsking}
        title={t.confirmTitle(bookingNumber)}
        body={
          to && ENDING.has(to) && isPaid
            ? `${t.confirmBody(label, bookingNumber)} ${t.refundNote}`
            : t.confirmBody(label, bookingNumber)
        }
        confirmLabel={label}
        tone={to && ENDING.has(to) ? 'danger' : 'default'}
        isPending={pending}
        onConfirm={() => {
          setAsking(false);
          // `to` is in the hidden field once React has rendered it.
          requestAnimationFrame(() => form.current?.requestSubmit());
        }}
      />
      <ReauthDialog
        isOpen={reauthOpen}
        onOpenChange={setReauthOpen}
        onConfirmed={() => {
          setReauthOpen(false);
          form.current?.requestSubmit();
        }}
      />
    </>
  );
}
