import Form from 'next/form';
import { FilterAutoSubmit } from '@/components/destinations/FilterAutoSubmit';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { FilterFold } from '@/components/ui/FilterFold';
import { controlStyles } from '@/components/ui/formStyles';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { currencyOrder } from '@/lib/money';
import {
  countPackageFilters,
  packageLengthKeys,
  type PackageFilters as Filters,
} from '@/lib/validation/package-filters';
import type { Destination } from '@/types/domain';

export type PackageFiltersProps = {
  t: Dictionary;
  filters: Filters;
  destinations: Pick<Destination, 'slug' | 'name'>[];
  className?: string;
};

/** GET form like the guide filters: works without JavaScript, keeps filters in the URL. */
export function PackageFilters({ t, filters: f, destinations, className }: PackageFiltersProps) {
  const l = t.packages.filters;
  const selects = [
    {
      name: 'destination',
      label: l.destination,
      any: l.anyDestination,
      options: destinations.map((d) => ({ value: d.slug, label: d.name })),
    },
    {
      name: 'length',
      label: l.length,
      any: l.anyLength,
      options: packageLengthKeys.map((k) => ({ value: k, label: l.lengths[k] })),
    },
    {
      name: 'currency',
      label: l.currency,
      any: l.anyCurrency,
      options: currencyOrder.map((c) => ({ value: c, label: l.currencies[c] })),
    },
  ] as const;
  const values = {
    destination: f.destination ?? '',
    length: f.length ?? '',
    currency: f.currency ?? '',
  };
  return (
    <Form
      action="/packages"
      // Keep the visitor's place: the results are right below or beside the form.
      scroll={false}
      aria-labelledby="package-filters-title"
      className={cn(
        'rounded-card border border-stone-200 bg-stone-25 px-4 py-2 shadow-soft lg:p-card',
        className,
      )}
    >
      <h2 id="package-filters-title" className="font-display text-xl font-semibold max-lg:sr-only">
        {l.title}
      </h2>
      <FilterFold label={l.fold(countPackageFilters(f))}>
        <p className="mt-1 text-sm text-stone-700">{l.autoNote}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
          {selects.map((s) => (
            <Field key={s.name} htmlFor={`p-${s.name}`} label={s.label}>
              <select
                id={`p-${s.name}`}
                name={s.name}
                defaultValue={values[s.name]}
                className={controlStyles}
              >
                <option value="">{s.any}</option>
                {s.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
          ))}
        </div>
        <Button type="submit" label={l.submit} className="mt-5 w-full max-lg:mb-2" />
      </FilterFold>
      <FilterAutoSubmit values={values} />
    </Form>
  );
}
