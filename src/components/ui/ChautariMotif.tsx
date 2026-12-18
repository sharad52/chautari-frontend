import { cn } from '@/lib/cn';

export type ChautariMotifProps = {
  /** Give a title only when the motif carries meaning; otherwise it is decorative and hidden. */
  title?: string;
  className?: string;
};

/**
 * The chautari: a low stepped stone platform with a pipal tree above it.
 * Drawn with currentColor so it takes the surrounding text color.
 */
export function ChautariMotif({ title, className }: ChautariMotifProps) {
  const a11y = title ? { role: 'img' as const } : { 'aria-hidden': true as const };
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('shrink-0', className)}
      focusable="false"
      {...a11y}
    >
      {title ? <title>{title}</title> : null}
      {/* pipal canopy */}
      <path d="M32 7c-8.5 0-15.5 4.6-16.6 11.2C9.8 19.4 7.4 25 10.4 29.2c2.8 3.9 8.2 4.2 11.5 2 2.9 2.7 6.6 3.8 10.1 3.8s7.2-1.1 10.1-3.8c3.3 2.2 8.7 1.9 11.5-2 3-4.2.6-9.8-5-11C47.5 11.6 40.5 7 32 7Z" />
      {/* trunk and two branches */}
      <path d="M32 47V35M32 41l-5.5-4.5M32 38.5l5-3.5" />
      {/* stepped stone platform */}
      <path d="M19 47h26v5H19zM11 52h42v5H11z" />
      <path d="M24 57v-5M40 57v-5M32 52v-5" strokeWidth={1.5} />
    </svg>
  );
}
