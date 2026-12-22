import { controlStyles, labelStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatMoney, multiplyMoney } from '@/lib/money';
import type { Money } from '@/types/domain';

export type PeopleStepProps = {
  people: number;
  onChange: (n: number) => void;
  /** min(seats left, group maximum) for the chosen departure. */
  max: number;
  /** The fewest people this booking needs for the date to run. */
  min: number;
  pricePerPerson: Money;
  /** Why the number was changed for the visitor. */
  notice?: string;
  error?: string;
};

const stepButton =
  'flex size-12 shrink-0 items-center justify-center rounded-full border border-stone-500 bg-stone-25 text-xl font-semibold text-pipal-800 hover:bg-pipal-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

/** Number of people, capped for the chosen date, with the total worked out in integer money. */
export function PeopleStep({
  people,
  onChange,
  max,
  min,
  pricePerPerson,
  notice,
  error,
}: PeopleStepProps) {
  const t = getDictionary('en');
  const b = t.booking;
  const valid = Number.isInteger(people) && people >= 1 && people <= max;
  const describedBy = [notice && 'people-notice', 'people-hint', error && 'people-error']
    .filter(Boolean)
    .join(' ');

  return (
    <div>
      {notice ? (
        <p id="people-notice" className="mb-4 rounded-control bg-marigold-100 px-3 py-2">
          {notice}
        </p>
      ) : null}
      <label htmlFor="people" className={labelStyles}>
        {b.peopleLabel}
      </label>
      <div className="mt-1.5 flex items-center gap-2">
        <button
          type="button"
          className={stepButton}
          onClick={() => onChange(Math.max(1, people - 1))}
          disabled={people <= 1}
          aria-label={b.fewer}
          aria-controls="people"
        >
          −
        </button>
        <input
          id="people"
          type="number"
          inputMode="numeric"
          min={1}
          max={max}
          step={1}
          value={Number.isNaN(people) ? '' : people}
          onChange={(e) => onChange(e.target.valueAsNumber)}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={cn(controlStyles, 'w-24 text-center tabular-nums')}
        />
        <button
          type="button"
          className={stepButton}
          onClick={() => onChange(Math.min(max, (Number.isNaN(people) ? 0 : people) + 1))}
          disabled={people >= max}
          aria-label={b.more}
          aria-controls="people"
        >
          +
        </button>
      </div>
      <p id="people-hint" className="mt-1.5 text-sm text-stone-700">
        {b.peopleHint(max, min)}
      </p>
      {error ? (
        <p id="people-error" role="alert" className="mt-1.5 font-semibold text-brick-700">
          {error}
        </p>
      ) : null}

      <p className="mt-6 text-lg" aria-live="polite">
        {b.total}:{' '}
        <span className="rounded-control bg-marigold-100 px-2 py-1 font-semibold tabular-nums">
          {valid ? formatMoney(multiplyMoney(pricePerPerson, people)) : '—'}
        </span>{' '}
        {valid ? <span className="text-stone-700">{b.totalFor(people)}</span> : null}
      </p>
    </div>
  );
}
