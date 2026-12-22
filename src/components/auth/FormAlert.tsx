'use client';

import { useEffect, useRef } from 'react';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import type { AuthErrorCode, FormState } from '@/lib/auth-forms';

export type FormAlertProps = {
  state: FormState;
  /** Seconds still to wait after a 429, from useCountdown. */
  waitLeft: number;
  /** Shown when the form answered "sent". */
  sentMessage?: string;
  /** Error text per code; the visitor texts unless given (the admin area has its own). */
  messages?: Record<AuthErrorCode, string>;
};

/**
 * The answer to a form: an error or a confirmation. Focus moves here on every
 * new answer so screen reader and keyboard users hear it. The countdown sits
 * outside the live region, so it is not read out every second.
 */
export function FormAlert({ state, waitLeft, sentMessage, messages }: FormAlertProps) {
  const t = getDictionary('en').auth;
  const ref = useRef<HTMLDivElement>(null);
  const at = state.status === 'idle' ? 0 : state.at;

  useEffect(() => {
    if (at) ref.current?.focus();
  }, [at]);

  if (state.status === 'idle' || state.status === 'enrolled') return null;

  if (state.status === 'sent') {
    return (
      <div
        ref={ref}
        tabIndex={-1}
        className="flex gap-3 rounded-card border border-pipal-600 bg-pipal-100 p-4 text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
      >
        <Icon name="check" className="mt-0.5 size-5 shrink-0 text-pipal-700" />
        <p role="status">{sentMessage}</p>
      </div>
    );
  }

  const minutes = Math.floor(waitLeft / 60);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="flex gap-3 rounded-card border border-brick-600 bg-brick-100 p-4 text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
    >
      <Icon name="info" className="mt-0.5 size-5 shrink-0 text-brick-700" />
      <div>
        <p role="alert" className="font-semibold text-brick-700">
          {(messages ?? t.errors)[state.code]}
        </p>
        {state.code === 'rate_limited' && waitLeft > 0 ? (
          <p className="mt-1 tabular-nums" data-testid="retry-wait">
            {t.errors.wait(t.duration(minutes, waitLeft - minutes * 60))}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Seconds to wait from a form answer, or 0. */
export function retryAfterOf(state: FormState): number {
  return state.status === 'error' && state.code === 'rate_limited' ? (state.retryAfter ?? 0) : 0;
}

export const answerKey = (state: FormState) => (state.status === 'idle' ? 0 : state.at);
