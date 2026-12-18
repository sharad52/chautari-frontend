import { Badge } from './Badge';

export type SampleDataBadgeProps = {
  /** The visible text, for example "Sample data". */
  label: string;
  className?: string;
};

/** Marks invented agencies, guides and prices. Shown wherever sample content appears. */
export function SampleDataBadge({ label, className }: SampleDataBadgeProps) {
  return (
    <Badge tone="marigold" className={className}>
      <svg
        viewBox="0 0 16 16"
        className="size-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="8" cy="8" r="6.25" />
        <path d="M8 7.25v4M8 4.75v.01" strokeLinecap="round" />
      </svg>
      {label}
    </Badge>
  );
}
