'use client';

import { useEffect, useRef } from 'react';

/**
 * A booking step's heading. When the visitor arrives from another step, focus
 * moves here so keyboard and screen reader users start at the new step.
 */
export function StepHeading({
  id,
  children,
  moveFocus,
}: {
  id: string;
  children: string;
  moveFocus: boolean;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (moveFocus) ref.current?.focus();
  }, [moveFocus]);
  return (
    <h2
      id={id}
      ref={ref}
      tabIndex={-1}
      className="font-display text-2xl font-semibold text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold-600 sm:text-3xl"
    >
      {children}
    </h2>
  );
}
