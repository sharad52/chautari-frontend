'use client';

import { useEffect, useRef } from 'react';
import { fieldId } from '@/lib/admin/field-ids';

export type ErrorSummaryProps = {
  title: string;
  /** Path → message. Paths with no field on the screen are listed without a link. */
  errors: Record<string, string>;
  /** Labels by path, so the summary says which field. */
  labels: (path: string) => string | undefined;
  /** Changes on each failed save, so focus moves here again. */
  focusKey: unknown;
};

/** At the top of a form after a failed save: gets focus, links to each field with a problem. */
export function ErrorSummary({ title, errors, labels, focusKey }: ErrorSummaryProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [focusKey]);
  const entries = Object.entries(errors);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      aria-labelledby="error-summary-title"
      className="rounded-card border-2 border-brick-600 bg-brick-100 p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
    >
      <h2 id="error-summary-title" className="text-lg font-semibold text-brick-700">
        {title}
      </h2>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-stone-900">
        {entries.map(([path, message]) => {
          const label = labels(path);
          const text = label ? `${label}: ${message}` : message;
          const target =
            typeof document === 'undefined' ? null : document.getElementById(fieldId(path));
          return (
            <li key={path}>
              {label ? (
                <a
                  href={`#${fieldId(path)}`}
                  onClick={(e) => {
                    if (!target) return;
                    e.preventDefault();
                    target.focus();
                    target.scrollIntoView({ block: 'center' });
                  }}
                  className="font-semibold text-brick-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                >
                  {text}
                </a>
              ) : (
                text
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
