import Link from 'next/link';
import { ChautariMotif } from '@/components/ui/ChautariMotif';
import { cn } from '@/lib/cn';

export type LogoProps = {
  name: string;
  /** Accessible name of the link, for example "Chautari, home". */
  homeLabel: string;
  className?: string;
};

export function Logo({ name, homeLabel, className }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label={homeLabel}
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-control text-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600',
        className,
      )}
    >
      <ChautariMotif className="size-9" />
      <span className="font-display text-2xl font-semibold tracking-tight text-pipal-900">
        {name}
      </span>
    </Link>
  );
}
