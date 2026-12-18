import { cn } from '@/lib/cn';

export type BookingStepsProps = {
  label: string;
  steps: string[];
  /** 0-based index of the current step. */
  current: number;
  className?: string;
};

/** "1 Choose a date → 2 How many people → …" with the current step marked for screen readers. */
export function BookingSteps({ label, steps, current, className }: BookingStepsProps) {
  return (
    <nav aria-label={label} className={className}>
      <ol className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {steps.map((s, i) => (
          <li
            key={s}
            aria-current={i === current ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2',
              i === current ? 'font-semibold text-stone-900' : 'text-stone-700',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'flex size-7 items-center justify-center rounded-full border text-sm',
                i < current && 'border-pipal-700 bg-pipal-700 text-stone-50',
                i === current && 'border-pipal-700 bg-pipal-100 text-pipal-800',
                i > current && 'border-stone-500 text-stone-700',
              )}
            >
              {i < current ? '✓' : i + 1}
            </span>
            {s}
          </li>
        ))}
      </ol>
    </nav>
  );
}
