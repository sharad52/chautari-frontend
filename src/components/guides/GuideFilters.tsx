import Form from 'next/form';
import { FilterAutoSubmit } from '@/components/destinations/FilterAutoSubmit';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { FilterFold } from '@/components/ui/FilterFold';
import { controlStyles } from '@/components/ui/formStyles';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { languageName } from '@/lib/format';
import { countGuideFilters, type GuideFilters as Filters } from '@/lib/validation/guide-filters';
import type { Destination } from '@/types/domain';

export type GuideFiltersProps = {
  t: Dictionary;
  filters: Filters;
  destinations: Pick<Destination, 'slug' | 'name'>[];
  /** ISO 639-1 codes spoken by at least one guide. */
  languages: string[];
  className?: string;
};

/** GET form like the destination filters: works without JavaScript, keeps filters in the URL. */
export function GuideFilters({
  t,
  filters: f,
  destinations,
  languages,
  className,
}: GuideFiltersProps) {
  const l = t.guides.filters;
  return (
    <Form
      action="/guides"
      // Keep the visitor's place: the results are right below or beside the form.
      scroll={false}
      aria-labelledby="guide-filters-title"
      className={cn(
        'rounded-card border border-stone-200 bg-stone-25 px-4 py-2 shadow-soft lg:p-card',
        className,
      )}
    >
      <h2 id="guide-filters-title" className="font-display text-xl font-semibold max-lg:sr-only">
        {l.title}
      </h2>
      <FilterFold label={l.fold(countGuideFilters(f))}>
        <p className="mt-1 text-sm text-stone-700">{l.autoNote}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Field htmlFor="g-destination" label={l.destination}>
            <select
              id="g-destination"
              name="destination"
              defaultValue={f.destination ?? ''}
              className={controlStyles}
            >
              <option value="">{l.anyDestination}</option>
              {destinations.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="g-language" label={l.language}>
            <select
              id="g-language"
              name="language"
              defaultValue={f.language ?? ''}
              className={controlStyles}
            >
              <option value="">{l.anyLanguage}</option>
              {languages.map((code) => (
                <option key={code} value={code}>
                  {languageName(code)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Button type="submit" label={l.submit} className="mt-5 w-full max-lg:mb-2" />
      </FilterFold>
      <FilterAutoSubmit values={{ destination: f.destination ?? '', language: f.language ?? '' }} />
    </Form>
  );
}
