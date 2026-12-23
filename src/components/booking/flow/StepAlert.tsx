'use client';

import { useEffect, useRef } from 'react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';

export type StepAlertProps = {
  message: string;
  /** Changes with each new answer from the server, so focus moves here again. */
  focusKey?: unknown;
  tone?: 'error' | 'info';
  className?: string;
};

/** One message above a booking step: a problem, or news such as a fresh price. Gets focus when it appears. */
export function StepAlert({ message, focusKey, tone = 'error', className }: StepAlertProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [focusKey]);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex gap-3 rounded-card border-2 p-4 text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600',
        tone === 'error' ? 'border-brick-600 bg-brick-100' : 'border-marigold-600 bg-marigold-100',
        className,
      )}
    >
      <Icon
        name={tone === 'error' ? 'alert' : 'info'}
        className={cn(
          'mt-0.5 size-5 shrink-0',
          tone === 'error' ? 'text-brick-700' : 'text-stone-900',
        )}
      />
      <p className="font-semibold">{message}</p>
    </div>
  );
}
