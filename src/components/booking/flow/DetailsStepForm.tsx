'use client';

import { useActionState, useState } from 'react';
import { detailsAction } from '@/app/(site)/booking/[packageSlug]/actions';
import { ErrorSummary } from '@/components/admin/ErrorSummary';
import { Button } from '@/components/ui/Button';
import { controlStyles, labelStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import { fieldId } from '@/lib/admin/field-ids';
import { idleStep, type BookingField } from '@/lib/booking-form';
import { cn } from '@/lib/cn';
import { StepAlert } from './StepAlert';

type DetailField = Extract<BookingField, 'fullName' | 'email' | 'phone' | 'country' | 'note'>;

export type DetailsStepFormProps = {
  slug: string;
  initial: Record<DetailField, string>;
  countries: Array<{ code: string; name: string }>;
};

/** Step 2: the lead traveller, filled in from the account, and an optional note. */
export function DetailsStepForm({ slug, initial, countries }: DetailsStepFormProps) {
  const t = getDictionary('en').bookingFlow;
  const [state, action, pending] = useActionState(detailsAction, idleStep);
  const [values, setValues] = useState(initial);
  const [seen, setSeen] = useState(0);
  const at = state.status === 'error' ? state.at : 0;
  if (at !== seen) {
    setSeen(at);
    if (state.status === 'error' && state.values) setValues((v) => ({ ...v, ...state.values }));
  }
  const errors = state.status === 'error' ? state.fieldErrors : {};
  const labelOf: Record<DetailField, string> = {
    fullName: t.details.fullName,
    email: t.details.email,
    phone: t.details.phone,
    country: t.details.country,
    note: t.details.note,
  };
  const set = (name: DetailField) => (v: string) => setValues((p) => ({ ...p, [name]: v }));

  const describedBy = (name: DetailField, hint?: boolean) =>
    cn(hint && `${name}-hint`, errors[name] && `${name}-error`) || undefined;
  const errorText = (name: DetailField) =>
    errors[name] ? (
      <p id={`${name}-error`} className="text-sm font-semibold text-brick-700">
        {errors[name]}
      </p>
    ) : null;

  const textField = (
    name: Exclude<DetailField, 'country' | 'note'>,
    props: { type: string; autoComplete: string; hint?: string; inputMode?: 'email' | 'tel' },
  ) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId(name)} className={labelStyles}>
        {labelOf[name]}
      </label>
      <input
        id={fieldId(name)}
        name={name}
        type={props.type}
        autoComplete={props.autoComplete}
        inputMode={props.inputMode}
        required
        value={values[name]}
        onChange={(e) => set(name)(e.target.value)}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={describedBy(name, Boolean(props.hint))}
        className={controlStyles}
      />
      {props.hint ? (
        <p id={`${name}-hint`} className="text-sm text-stone-700">
          {props.hint}
        </p>
      ) : null}
      {errorText(name)}
    </div>
  );

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <input type="hidden" name="slug" value={slug} />
      {state.status === 'error' && state.message ? (
        <StepAlert message={state.message} focusKey={state.at} />
      ) : null}
      {Object.keys(errors).length > 0 ? (
        <ErrorSummary
          title={t.errors.summary}
          errors={errors}
          labels={(path) => labelOf[path as DetailField]}
          focusKey={at}
        />
      ) : null}
      {textField('fullName', { type: 'text', autoComplete: 'name' })}
      {textField('email', { type: 'email', autoComplete: 'email', inputMode: 'email' })}
      {textField('phone', {
        type: 'tel',
        autoComplete: 'tel',
        inputMode: 'tel',
        hint: t.details.phoneHint,
      })}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={fieldId('country')} className={labelStyles}>
          {labelOf.country}
        </label>
        <select
          id={fieldId('country')}
          name="country"
          autoComplete="country"
          required
          value={values.country}
          onChange={(e) => set('country')(e.target.value)}
          aria-invalid={errors.country ? true : undefined}
          aria-describedby={describedBy('country')}
          className={controlStyles}
        >
          <option value="">{t.details.chooseCountry}</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        {errorText('country')}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={fieldId('note')} className={labelStyles}>
          {labelOf.note}
        </label>
        <textarea
          id={fieldId('note')}
          name="note"
          rows={4}
          maxLength={1000}
          value={values.note}
          onChange={(e) => set('note')(e.target.value)}
          aria-invalid={errors.note ? true : undefined}
          aria-describedby={describedBy('note', true)}
          className={cn(controlStyles, 'min-h-28')}
        />
        <p id="note-hint" className="text-sm text-stone-700">
          {t.details.noteHint}
        </p>
        {errorText('note')}
      </div>
      <div>
        <Button
          type="submit"
          size="lg"
          label={pending ? t.details.working : t.details.submit}
          isLoading={pending}
          isDisabled={pending}
        />
      </div>
    </form>
  );
}
