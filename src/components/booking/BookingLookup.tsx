'use client';

import { Banner } from '@astryxdesign/core/Banner';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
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

  const field = (
    name: Field,
    label: string,
    type: 'text' | 'email',
    autoComplete: string,
    hint?: string,
  ) => (
    <TextInput
      id={`l-${name}`}
      htmlName={name}
      type={type}
      size="lg"
      autoComplete={autoComplete}
      autoCapitalize={name === 'bookingNumber' ? 'characters' : undefined}
      hasSpellCheck={false}
      label={label}
      description={hint}
      value={values[name]}
      onChange={(v) => {
        setValues((prev) => ({ ...prev, [name]: v }));
        // An error goes as soon as the answer is right.
        if (lookupBookingSchema.shape[name].safeParse(v).success) {
          setErrors((prev) => {
            const rest = { ...prev };
            delete rest[name];
            return rest;
          });
        }
      }}
      status={errors[name] ? { type: 'error', message: errors[name] } : undefined}
      width="100%"
    />
  );

  return (
    <div>
      <form noValidate onSubmit={onSubmit}>
        <div ref={summaryRef} tabIndex={-1} aria-live="polite">
          {Object.keys(errors).length > 0 ? (
            <Banner
              status="error"
              title={t.booking.contact.errorSummary}
              collapsible={false}
              className="mb-6"
            >
              <ul className="list-disc pl-5 text-brick-700">
                {(Object.keys(errors) as Field[]).map((k) => (
                  <li key={k}>
                    <a href={`#l-${k}`} className="underline underline-offset-4">
                      {errors[k]}
                    </a>
                  </li>
                ))}
              </ul>
            </Banner>
          ) : null}
        </div>
        <div className="grid gap-5">
          {field('bookingNumber', l.number, 'text', 'off', l.numberHint)}
          {field('email', l.email, 'email', 'email')}
        </div>
        <Button
          type="submit"
          size="lg"
          className="mt-6"
          label={l.submit}
          isLoading={state.kind === 'loading'}
        />
      </form>

      <div ref={resultRef} tabIndex={-1} aria-live="polite" className="mt-8 empty:mt-0">
        {state.kind === 'found' ? (
          <section aria-labelledby="lookup-result">
            <h2 id="lookup-result" className="font-display text-2xl font-semibold">
              {l.resultTitle}: <span className="tracking-wider">{state.booking.bookingNumber}</span>
            </h2>
            {state.booking.isDemo ? (
              <Banner
                status="warning"
                icon={<Icon name="info" className="size-5" />}
                title={t.booking.done.demoBanner}
                className="mt-3"
              />
            ) : null}
            <BookingSummary booking={state.booking} className="mt-4" />
          </section>
        ) : null}
        {state.kind === 'missing' ? <Banner status="info" title={l.notFound} /> : null}
        {state.kind === 'error' ? <Banner status="error" title={state.message} /> : null}
      </div>
    </div>
  );
}
