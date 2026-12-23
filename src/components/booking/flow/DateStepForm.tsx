'use client';

import { useActionState, useState } from 'react';
import { quoteAction } from '@/app/(site)/booking/[packageSlug]/actions';
import { ErrorSummary } from '@/components/admin/ErrorSummary';
import { Button } from '@/components/ui/Button';
import { controlStyles, labelStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import { fieldId } from '@/lib/admin/field-ids';
import { idleStep } from '@/lib/booking-form';
import { cn } from '@/lib/cn';
import { StepAlert } from './StepAlert';

export type DateChoice = {
  id: string;
  /** The date as shown, e.g. 'Mon, 11 Jan 2027'. */
  label: string;
  seatsText: string;
  /** Why it cannot be chosen, in words; undefined when it can. */
  blockedText?: string;
};

export type DateStepFormProps = {
  slug: string;
  packageId: string;
  choices: DateChoice[];
  initialDeparture: string | null;
  initialPeople: number;
  groupMin: number;
  groupMax: number;
};

/**
 * Step 1: a date and the number of people. It sends only those and the
 * package id; the server answers with its own price.
 */
export function DateStepForm({
  slug,
  packageId,
  choices,
  initialDeparture,
  initialPeople,
  groupMin,
  groupMax,
}: DateStepFormProps) {
  const t = getDictionary('en').bookingFlow;
  const [state, action, pending] = useActionState(quoteAction, idleStep);
  const [departure, setDeparture] = useState(initialDeparture ?? '');
  const [people, setPeople] = useState(String(initialPeople));
  const errors = state.status === 'error' ? state.fieldErrors : {};
  const labels = (path: string) =>
    path === 'departureId' ? t.date.legend : path === 'people' ? t.date.people : undefined;
  const firstOpen = choices.find((c) => !c.blockedText)?.id;

  return (
    <form action={action} noValidate className="flex flex-col gap-6">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="packageId" value={packageId} />
      {state.status === 'error' && state.message ? (
        <StepAlert message={state.message} focusKey={state.at} />
      ) : null}
      {Object.keys(errors).length > 0 ? (
        <ErrorSummary
          title={t.errors.summary}
          errors={errors}
          labels={labels}
          focusKey={state.status === 'error' ? state.at : 0}
        />
      ) : null}

      <fieldset
        aria-describedby={errors.departureId ? 'departureId-error' : undefined}
        className="flex flex-col gap-3"
      >
        <legend className={cn(labelStyles, 'mb-3 text-lg')}>{t.date.legend}</legend>
        {errors.departureId ? (
          <p id="departureId-error" className="text-sm font-semibold text-brick-700">
            {errors.departureId}
          </p>
        ) : null}
        <ul className="grid gap-3 sm:grid-cols-2">
          {choices.map((c) => {
            const disabled = Boolean(c.blockedText);
            const checked = departure === c.id;
            return (
              <li key={c.id}>
                <label
                  className={cn(
                    'flex min-h-16 cursor-pointer items-start gap-3 rounded-card border bg-stone-25 p-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-marigold-600',
                    checked ? 'border-2 border-pipal-700 bg-pipal-100' : 'border-stone-300',
                    disabled && 'cursor-not-allowed bg-stone-100 text-stone-700',
                  )}
                >
                  <input
                    type="radio"
                    name="departureId"
                    value={c.id}
                    id={c.id === firstOpen ? fieldId('departureId') : undefined}
                    checked={checked}
                    disabled={disabled}
                    onChange={() => setDeparture(c.id)}
                    className="mt-1 size-5 shrink-0 accent-pipal-700"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="font-semibold text-stone-900 tabular-nums">{c.label}</span>
                    <span className="text-sm text-stone-700">
                      {c.blockedText ? t.date.cannot(c.blockedText) : c.seatsText}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <div className="flex max-w-xs flex-col gap-1.5">
        <label htmlFor={fieldId('people')} className={labelStyles}>
          {t.date.people}
        </label>
        <input
          id={fieldId('people')}
          name="people"
          type="number"
          inputMode="numeric"
          min={1}
          max={groupMax}
          step={1}
          required
          value={people}
          onChange={(e) => setPeople(e.target.value)}
          aria-invalid={errors.people ? true : undefined}
          aria-describedby={cn('people-hint', errors.people && 'people-error')}
          className={controlStyles}
        />
        <p id="people-hint" className="text-sm text-stone-700">
          {t.date.peopleHint(1, groupMax)} {groupMin > 1 ? t.date.minNote(groupMin) : null}
        </p>
        {errors.people ? (
          <p id="people-error" className="text-sm font-semibold text-brick-700">
            {errors.people}
          </p>
        ) : null}
      </div>

      <div>
        <Button
          type="submit"
          size="lg"
          label={pending ? t.date.working : t.date.submit}
          isLoading={pending}
          isDisabled={pending}
        />
      </div>
    </form>
  );
}
