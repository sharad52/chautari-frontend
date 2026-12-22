import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';

export type Fact = { icon: IconName; label: string; value: ReactNode; className?: string };

export type FactsPanelProps = {
  label: string;
  facts: Fact[];
  /** Column classes for the grid: two columns on phones unless changed. */
  className?: string;
};

/** The key facts of a detail page, overlapping the photo header from md up. */
export function FactsPanel({ label, facts, className }: FactsPanelProps) {
  return (
    <section
      aria-label={label}
      className="relative z-10 mx-auto mt-6 w-full max-w-6xl px-4 sm:px-6 md:-mt-12"
    >
      <dl
        className={cn(
          'grid grid-cols-2 gap-px overflow-hidden rounded-card border border-stone-200 bg-stone-200 shadow-soft',
          className,
        )}
      >
        {facts.map((f) => (
          <div key={f.label} className={cn('flex gap-2.5 bg-stone-25 p-4 lg:p-5', f.className)}>
            <Icon name={f.icon} className="mt-0.5 size-5 shrink-0 text-pipal-700" />
            <div className="min-w-0">
              <dt className="text-sm text-stone-700">{f.label}</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{f.value}</dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}
