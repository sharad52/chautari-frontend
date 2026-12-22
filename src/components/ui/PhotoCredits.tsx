import type { PhotoCredit } from '@/types/media';
import { cn } from '@/lib/cn';

export type PhotoCreditsProps = {
  title: string;
  intro: string;
  sourceLabel: string;
  /** label: what the photo shows, for example the destination name. */
  /** Items without a credit are left out. */
  items: Array<{ label: string; credit: PhotoCredit | null }>;
  className?: string;
};

const linkClass =
  'rounded-control text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

/** Attribution for Creative Commons photos, folded away so it does not compete with content. */
export function PhotoCredits({ title, intro, sourceLabel, items, className }: PhotoCreditsProps) {
  return (
    <details className={cn('group text-sm text-stone-700', className)}>
      <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control font-semibold text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600">
        <svg
          viewBox="0 0 16 16"
          className="size-4 motion-safe:transition-transform group-open:rotate-90"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
          focusable="false"
        >
          <path d="m6 3 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {title}
      </summary>
      <p className="mt-2">{intro}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {items
          .flatMap(({ label, credit }) => (credit ? [{ label, credit }] : []))
          .map(({ label, credit }) => (
            <li key={credit.sourceUrl}>
              <span className="font-semibold text-stone-900">{label}</span>: {credit.author},{' '}
              <a href={credit.licenseUrl} className={linkClass} rel="license noopener">
                {credit.license}
              </a>{' '}
              ·{' '}
              <a href={credit.sourceUrl} className={linkClass} rel="noopener">
                {sourceLabel}
              </a>
            </li>
          ))}
      </ul>
    </details>
  );
}
