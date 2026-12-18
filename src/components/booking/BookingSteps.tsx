import { cn } from '@/lib/cn';

export type BookingStepsProps = {
  label: string;
  steps: string[];
  /** 0-based index of the current step. */
  current: number;
  className?: string;
};

/** A segmented progress bar with step names; the current step is marked for screen readers. */
export function BookingSteps({ label, steps, current, className }: BookingStepsProps) {
  return (
    <nav aria-label={label} className={className}>
      <ol className="grid grid-cols-4 gap-2">
        {steps.map((s, i) => (
          <li key={s} aria-current={i === current ? 'step' : undefined} className="min-w-0">
            <span
              aria-hidden="true"
              className={cn(
                'block h-1.5 rounded-full motion-safe:transition-colors',
                i <= current ? 'bg-pipal-700' : 'bg-stone-200',
              )}
            />
            <span
              className={cn(
                'mt-2 flex items-center gap-1.5 text-sm max-sm:sr-only',
                i === current ? 'font-semibold text-stone-900' : 'text-stone-700',
              )}
            >
              <span aria-hidden="true" className="tabular-nums">
                {i < current ? '✓' : `${i + 1}.`}
              </span>
              <span className="truncate">{s}</span>
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
