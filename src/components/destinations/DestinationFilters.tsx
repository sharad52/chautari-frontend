import Form from 'next/form';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { controlStyles } from '@/components/ui/formStyles';
import { Icon } from '@/components/ui/Icon';
import type { Dictionary } from '@/i18n';
import { destinationSorts } from '@/lib/api/types';
import { cn } from '@/lib/cn';
import {
  countActiveFilters,
  type DestinationFilters as Filters,
} from '@/lib/validation/destination-filters';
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
  const active = countActiveFilters(f);
  return (
    <Form
      action="/destinations"
      // Keep the visitor's place: the results are right below or beside the form.
      scroll={false}
      aria-labelledby="filters-title"
      className={cn(
        'rounded-card border border-stone-200 bg-stone-25 p-4 shadow-soft lg:p-card',
        className,
      )}
    >
      <h2 id="filters-title" className="font-display text-xl font-semibold max-lg:sr-only">
        {l.title}
      </h2>
      <Field htmlFor="f-q" label={l.search} className="lg:mt-3">
        <div className="flex gap-2">
          <input
            id="f-q"
            name="q"
            type="search"
            defaultValue={f.q ?? ''}
            placeholder={l.searchPlaceholder}
            autoComplete="off"
            className={cn(controlStyles, 'min-w-0 flex-1')}
          />
          <Button type="submit" variant="secondary" label={l.searchSubmit} className="lg:hidden" />
        </div>
      </Field>

      {/* Folded on phones and tablets, always open from lg (globals.css). */}
      <details className="filter-fold group mt-2 lg:mt-4">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-control font-semibold text-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 [&::-webkit-details-marker]:hidden">
          {l.fold(active)}
          <Icon
            name="chevronRight"
            className="size-5 rotate-90 group-open:-rotate-90 motion-safe:transition-transform"
          />
        </summary>
        <p className="text-sm text-stone-700 max-lg:mt-1">{l.autoNote}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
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
            <legend className="font-semibold text-stone-900">{l.days}</legend>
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
            <legend className="font-semibold text-stone-900">{l.budget}</legend>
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
        <Button type="submit" label={l.apply} className="mt-5 w-full" />
      </details>
      <FilterAutoSubmit
        values={{
          q: f.q ?? '',
          sort: f.sort,
          region: f.region ?? '',
          difficulty: f.difficulty ?? '',
          minDays: String(f.minDays ?? ''),
          maxDays: String(f.maxDays ?? ''),
          budget: f.budget ?? '',
          currency: f.currency,
        }}
      />
    </Form>
  );
}
