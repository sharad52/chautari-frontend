import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';

export const BOOKING_STEPS = ['date', 'details', 'review', 'payment', 'done'] as const;
export type BookingStage = (typeof BOOKING_STEPS)[number];

/** Where the visitor is in the five booking steps. Text says it, not only colour. */
export function BookingProgress({ current }: { current: BookingStage }) {
  const t = getDictionary('en').bookingFlow;
  const index = BOOKING_STEPS.indexOf(current);
  return (
    <nav aria-label={t.stepsLabel}>
      <p className="text-sm font-semibold text-stone-700 sm:sr-only">
        {t.stepOf(index + 1, BOOKING_STEPS.length)}: {t.steps[current]}
      </p>
      <ol className="mt-2 hidden gap-2 sm:flex">
        {BOOKING_STEPS.map((step, i) => {
          const done = i < index;
          const now = i === index;
          return (
            <li
              key={step}
              aria-current={now ? 'step' : undefined}
              className={cn(
                'flex flex-1 items-center gap-2 border-t-4 pt-2 text-sm',
                done && 'border-pipal-700 text-stone-900',
                now && 'border-marigold-600 font-semibold text-stone-900',
                !done && !now && 'border-stone-300 text-stone-700',
              )}
            >
              {done ? <Icon name="check" className="size-4 text-pipal-700" /> : null}
              <span>
                {t.steps[step]}
                <span className="sr-only"> {done ? t.done : now ? t.current : ''}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
