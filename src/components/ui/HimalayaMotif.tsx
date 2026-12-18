import { cn } from '@/lib/cn';

export type HimalayaMotifProps = {
  /** Give a title only when the motif carries meaning; otherwise it is decorative and hidden. */
  title?: string;
  className?: string;
};

/**
 * Line version of the logo: sun, twin-summit peak and a tiered pagoda.
 * Drawn with currentColor so it takes the surrounding text color.
 */
export function HimalayaMotif({ title, className }: HimalayaMotifProps) {
  const a11y = title ? { role: 'img' as const } : { 'aria-hidden': true as const };
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('shrink-0', className)}
      focusable="false"
      {...a11y}
    >
      {title ? <title>{title}</title> : null}
      <circle cx="50" cy="13" r="5" />
      <path d="M3 51 22 17l5 6.5 5-9.5 10 17" />
      <path d="M15.5 28.5l4 3 3.5-4 4 5 4.5-5.5 4 3.5" />
      <path d="M45 27v4M45 31l6 6H39ZM42 37v3M48 37v3M41 40h8l5.5 6h-19ZM39 46v3M51 46v3M38 49h14l7 6H31ZM36.5 55v5M53.5 55v5M43 60v-3.5h4V60" />
      <path d="M3 60h58" />
    </svg>
  );
}
