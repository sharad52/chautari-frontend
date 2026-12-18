import Form from 'next/form';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { controlStyles } from '@/components/ui/formStyles';
import type { Dictionary } from '@/i18n';
import { destinationSorts } from '@/lib/api/types';
import { cn } from '@/lib/cn';
import type { DestinationFilters as Filters } from '@/lib/validation/destination-filters';
import { difficulties, type Region } from '@/types/domain';
import { FilterAutoSubmit } from './FilterAutoSubmit';

export type DestinationFiltersProps = {
  t: Dictionary;
  filters: Filters;
  regions: Region[];
  className?: string;
};

/**
 * A plain GET form: it works with JavaScript off, and the URL keeps the filters
 * so results can be shared. next/form makes the submit a client navigation.
 */
export function DestinationFilters({ t, filters: f, regions, className }: DestinationFiltersProps) {
  const l = t.destinations.filters;
  return (
    <Form
      action="/destinations"
      aria-labelledby="filters-title"
      className={cn(
        'rounded-card border border-stone-200 bg-stone-25 p-5 shadow-soft sm:p-6',
        className,
      )}
    >
      <h2 id="filters-title" className="font-display text-xl font-semibold">
        {l.title}
      </h2>
      <p className="mt-1 text-sm text-stone-700">{l.autoNote}</p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <Field htmlFor="f-q" label={l.search} className="sm:col-span-2 lg:col-span-1">
          <input
            id="f-q"
            name="q"
            type="search"
            defaultValue={f.q ?? ''}
            placeholder={l.searchPlaceholder}
            autoComplete="off"
            className={controlStyles}
          />
        </Field>

        <Field htmlFor="f-sort" label={l.sort}>
          <select id="f-sort" name="sort" defaultValue={f.sort} className={controlStyles}>
            {destinationSorts.map((s) => (
              <option key={s} value={s}>
                {t.destinations.sorts[s]}
              </option>
            ))}
          </select>
        </Field>

        <Field htmlFor="f-region" label={l.region}>
          <select
            id="f-region"
            name="region"
            defaultValue={f.region ?? ''}
            className={controlStyles}
          >
            <option value="">{l.anyRegion}</option>
            {regions.map((r) => (
              <option key={r.slug} value={r.slug}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>

        <Field htmlFor="f-difficulty" label={l.difficulty}>
          <select
            id="f-difficulty"
            name="difficulty"
            defaultValue={f.difficulty ?? ''}
            className={controlStyles}
          >
            <option value="">{l.anyDifficulty}</option>
            {difficulties.map((d) => (
              <option key={d} value={d}>
                {t.difficulty[d]}
              </option>
            ))}
          </select>
        </Field>

        <fieldset className="min-w-0">
          <legend className="text-sm font-semibold text-stone-900">{l.days}</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-3">
            <Field htmlFor="f-min" label={l.minDays}>
              <input
                id="f-min"
                name="minDays"
                type="number"
                inputMode="numeric"
                min={1}
                max={60}
                defaultValue={f.minDays ?? ''}
                className={controlStyles}
              />
            </Field>
            <Field htmlFor="f-max" label={l.maxDays}>
              <input
                id="f-max"
                name="maxDays"
                type="number"
                inputMode="numeric"
                min={1}
                max={60}
                defaultValue={f.maxDays ?? ''}
                className={controlStyles}
              />
            </Field>
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="text-sm font-semibold text-stone-900">{l.budget}</legend>
          <div className="mt-1.5 grid grid-cols-[1fr_6rem] gap-3">
            <Field htmlFor="f-budget" label={l.budgetAmount}>
              <input
                id="f-budget"
                name="budget"
                type="text"
                inputMode="numeric"
                pattern="[0-9, ]*"
                defaultValue={f.budget ?? ''}
                aria-describedby="f-budget-hint"
                className={controlStyles}
              />
            </Field>
            <Field htmlFor="f-currency" label={l.currency}>
              <select
                id="f-currency"
                name="currency"
                defaultValue={f.currency}
                className={controlStyles}
              >
                <option value="NPR">NPR</option>
                <option value="USD">USD</option>
              </select>
            </Field>
          </div>
          <p id="f-budget-hint" className="mt-1.5 text-sm text-stone-700">
            {l.budgetHint}
          </p>
        </fieldset>
      </div>

      <Button type="submit" className="mt-5 w-full">
        {l.apply}
      </Button>
      <FilterAutoSubmit />
    </Form>
  );
}
