'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { controlStyles, labelStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import { getApi, isApiError } from '@/lib/api';
import { lookupBookingSchema } from '@/lib/validation/booking';
import type { Booking } from '@/types/domain';
import { BookingSummary } from './BookingSummary';

export type BookingLookupProps = {
  /** From ?number= after a booking. Never the email: that stays out of URLs. */
  initialNumber?: string;
};

type Field = 'bookingNumber' | 'email';

/** Find a booking by number and email. The email is sent in a POST body only. */
export function BookingLookup({ initialNumber = '' }: BookingLookupProps) {
  const t = getDictionary('en');
  const l = t.lookup;
  const [values, setValues] = useState({ bookingNumber: initialNumber, email: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [state, setState] = useState<
    | { kind: 'idle' }
    | { kind: 'loading' }
    | { kind: 'found'; booking: Booking }
    | { kind: 'missing' }
    | { kind: 'error'; message: string }
  >({ kind: 'idle' });
  const resultRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = lookupBookingSchema.safeParse(values);
    if (!parsed.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of parsed.error.issues) {
        const f = issue.path[0] as Field;
        next[f] ??= l.errors[f];
      }
      setErrors(next);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setErrors({});
    setState({ kind: 'loading' });
    try {
      const found = await getApi().lookupBooking(parsed.data);
      setState(found ? { kind: 'found', booking: found } : { kind: 'missing' });
    } catch (err) {
      setState({ kind: 'error', message: t.apiErrors[isApiError(err) ? err.code : 'server'] });
    }
    requestAnimationFrame(() => resultRef.current?.focus());
  }

  const field = (name: Field, label: string, type: string, autoComplete: string, hint?: string) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`l-${name}`} className={labelStyles}>
        {label}
      </label>
      <input
        id={`l-${name}`}
        name={name}
        type={type}
        autoComplete={autoComplete}
        autoCapitalize={name === 'bookingNumber' ? 'characters' : undefined}
        spellCheck={false}
        value={values[name]}
        onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={
          [hint ? `l-${name}-hint` : null, errors[name] ? `l-${name}-error` : null]
            .filter(Boolean)
            .join(' ') || undefined
        }
        className={controlStyles}
      />
      {hint ? (
        <p id={`l-${name}-hint`} className="text-sm text-stone-700">
          {hint}
        </p>
      ) : null}
      {errors[name] ? (
        <p id={`l-${name}-error`} className="text-sm font-semibold text-brick-700">
          {errors[name]}
        </p>
      ) : null}
    </div>
  );

  return (
    <div>
      <form noValidate onSubmit={onSubmit} className="max-w-xl">
        <div ref={summaryRef} tabIndex={-1} aria-live="polite">
          {Object.keys(errors).length > 0 ? (
            <ul className="mb-4 list-disc rounded-card border border-brick-600 bg-brick-100 p-4 pl-8 font-semibold text-brick-700">
              {(Object.keys(errors) as Field[]).map((k) => (
                <li key={k}>
                  <a href={`#l-${k}`} className="underline underline-offset-4">
                    {errors[k]}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="grid gap-5">
          {field('bookingNumber', l.number, 'text', 'off', l.numberHint)}
          {field('email', l.email, 'email', 'email')}
        </div>
        <Button
          type="submit"
          className="mt-6"
          disabled={state.kind === 'loading'}
          aria-disabled={state.kind === 'loading' || undefined}
        >
          {state.kind === 'loading' ? l.searching : l.submit}
        </Button>
      </form>

      <div ref={resultRef} tabIndex={-1} aria-live="polite" className="mt-10">
        {state.kind === 'found' ? (
          <section aria-labelledby="lookup-result">
            <h2 id="lookup-result" className="font-display text-2xl font-semibold">
              {l.resultTitle}: <span className="tracking-wider">{state.booking.bookingNumber}</span>
            </h2>
            {state.booking.isDemo ? (
              <p className="mt-3 rounded-card border border-marigold-400 bg-marigold-100 px-4 py-3 font-semibold">
                {t.booking.done.demoBanner}
              </p>
            ) : null}
            <BookingSummary booking={state.booking} className="mt-4" />
          </section>
        ) : null}
        {state.kind === 'missing' ? (
          <p className="rounded-card border border-stone-200 bg-stone-100 p-4">{l.notFound}</p>
        ) : null}
        {state.kind === 'error' ? (
          <p
            role="alert"
            className="rounded-card border border-brick-600 bg-brick-100 p-4 font-semibold text-brick-700"
          >
            {state.message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
