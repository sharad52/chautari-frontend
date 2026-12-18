import { Badge } from './Badge';
import { Icon } from './Icon';

export type SampleDataBadgeProps = {
  /** The visible text, for example "Sample data". */
  label: string;
  className?: string;
};

/** Marks invented agencies, guides and prices. Shown wherever sample content appears. */
export function SampleDataBadge({ label, className }: SampleDataBadgeProps) {
  return (
    <Badge
      tone="marigold"
      label={label}
      icon={<Icon name="info" className="size-3.5" />}
      className={className}
    />
  );
}
