'use client';

import { useEffect, useRef, useState } from 'react';
import { BookingBar } from '@/components/packages/BookingBar';
import { PriceTag } from '@/components/packages/PriceTag';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { getApi, isApiError } from '@/lib/api';
import type { PackageDetail } from '@/lib/api/types';
import { canBook, departureBlockReason, maxPeople } from '@/lib/booking-rules';
import { cn } from '@/lib/cn';
import { todayInNepal } from '@/lib/dates';
import { formatMoney, multiplyMoney } from '@/lib/money';
import { bookingContactSchema } from '@/lib/validation/booking';
import type { Booking, Departure } from '@/types/domain';
import { BookingConfirmation } from './BookingConfirmation';
import { BookingSidebar } from './BookingSidebar';
import { BookingSteps } from './BookingSteps';
import { ContactStep, type ContactField, type ContactValues } from './ContactStep';
import { DepartureStep } from './DepartureStep';
import { PeopleStep } from './PeopleStep';
import { ReviewStep } from './ReviewStep';

const stepOrder = ['departure', 'people', 'contact', 'review'] as const;
type Step = (typeof stepOrder)[number];

export type BookingFlowProps = {
  pkg: PackageDetail;
  /** Pre-selected from ?departure= on the package page's "Book this date" links. */
  initialDepartureId?: string;
  isDemo: boolean;
};

/**
 * The booking wizard. Rules are checked here for quick feedback and again by
 * the API, which has the final say. Focus moves to each new step's heading.
 */
export function BookingFlow({ pkg, initialDepartureId, isDemo }: BookingFlowProps) {
  const t = getDictionary('en');
  const b = t.booking;
  const [today] = useState(() => todayInNepal());
  const [departures, setDepartures] = useState<Departure[]>(pkg.departures);
  const [step, setStep] = useState<Step>('departure');
  const [departureId, setDepartureId] = useState<string | null>(() => {
    const d = pkg.departures.find((x) => x.id === initialDepartureId);
    return d && departureBlockReason(d, today) === null ? d.id : null;
  });
  const [people, setPeople] = useState(Math.max(1, pkg.groupSize.min));
  const [contact, setContact] = useState<ContactValues>({
    name: '',
    email: '',
    phone: '',
    nationality: '',
    note: '',
  });
  const [errors, setErrors] = useState<{
    departure?: string;
    people?: string;
    contact: Partial<Record<ContactField, string>>;
    api?: string;
  }>({ contact: {} });
  const [submitting, setSubmitting] = useState(false);
  const [booking, setBooking] = useState<Booking | null>(null);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const apiErrorRef = useRef<HTMLParagraphElement>(null);
  // The step whose heading last had focus. Starts as the first step so the page
  // does not steal focus on load (a ref, so dev-mode double effects stay quiet).
  const focusedStep = useRef<string>('departure');

  // Seats change as people book: refresh in the browser (in mock mode this also
  // counts demo bookings saved in this browser).
  useEffect(() => {
    let alive = true;
    getApi()
      .getPackage(pkg.slug)
      .then((fresh) => {
        if (alive && fresh) setDepartures(fresh.departures);
      })
      .catch(() => {
        /* keep the server copy; the API re-checks on submit */
      });
    return () => {
      alive = false;
    };
  }, [pkg.slug]);

  // Move focus to the new step's heading (or the confirmation) when it changes.
  const shown = booking ? 'done' : step;
  useEffect(() => {
    if (focusedStep.current === shown) return;
    focusedStep.current = shown;
    headingRef.current?.focus();
  }, [shown]);

  const departure = departures.find((d) => d.id === departureId) ?? null;
  const cap = departure ? maxPeople(departure, pkg) : 0;

  /** After a failed step: let the message render, then focus the field it is about. */
  function focusField(selector: string) {
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(selector)?.focus());
  }

  function go(next: Step) {
    setErrors((e) => ({ ...e, api: undefined }));
    setStep(next);
  }

  function nextFromDeparture() {
    if (!departure || departureBlockReason(departure, today) !== null) {
      setErrors((e) => ({ ...e, departure: b.departureRequired }));
      focusField('input[name="departure"]:enabled');
      return;
    }
    setErrors((e) => ({ ...e, departure: undefined }));
    if (people > cap) setPeople(Math.max(1, cap));
    go('people');
  }

  function nextFromPeople() {
    if (!departure) return go('departure');
    const rule = canBook(departure, pkg, people, today);
    if (!rule.ok) {
      setErrors((e) => ({ ...e, people: b.rules[rule.reason] }));
      focusField('#people');
      return;
    }
    setErrors((e) => ({ ...e, people: undefined }));
    go('contact');
  }

  function nextFromContact() {
    const trimmed = Object.fromEntries(
      Object.entries(contact).map(([k, v]) => [k, v.trim()]),
    ) as ContactValues;
    const parsed = bookingContactSchema.safeParse({
      ...trimmed,
      note: trimmed.note || undefined,
    });
    if (!parsed.success) {
      const fieldErrors: Partial<Record<ContactField, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as ContactField;
        fieldErrors[field] ??= b.contact.errors[field];
      }
      setErrors((e) => ({ ...e, contact: fieldErrors }));
      // Let the summary render, then move focus to it.
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setContact(trimmed);
    setErrors((e) => ({ ...e, contact: {} }));
    go('review');
  }

  async function confirm() {
    if (!departure) return go('departure');
    setSubmitting(true);
    setErrors((e) => ({ ...e, api: undefined }));
    try {
      const created = await getApi().createBooking({
        packageSlug: pkg.slug,
        departureId: departure.id,
        people,
        contact: { ...contact, note: contact.note || undefined },
      });
      setBooking(created);
    } catch (err) {
      const code = isApiError(err) ? err.code : 'server';
      const dateGone = code === 'sold_out' || code === 'past_departure';
      if (dateGone || code === 'not_enough_seats') {
        const fresh = await getApi()
          .getPackage(pkg.slug)
          .catch(() => null);
        if (fresh) setDepartures(fresh.departures);
        // Back to the step that can fix it; the contact details are kept.
        if (dateGone) setDepartureId(null);
        go(dateGone ? 'departure' : 'people');
      } else {
        requestAnimationFrame(() => apiErrorRef.current?.focus());
      }
      setErrors((e) => ({ ...e, api: t.apiErrors[code] }));
    } finally {
      setSubmitting(false);
    }
  }

  if (booking) {
    return (
      <Card padding={4} className="mx-auto max-w-3xl sm:p-8">
        <BookingConfirmation booking={booking} headingRef={headingRef} />
      </Card>
    );
  }

  const index = stepOrder.indexOf(step);
  const title = b.steps[step];
  // No total until people have been asked for: the first step only knows the price per person.
  const peopleSoFar = index > 0 ? people : null;
  const validPeople = peopleSoFar !== null && Number.isInteger(people) && people >= 1;
  const submitLabel =
    step === 'review'
      ? submitting
        ? b.review.submitting
        : isDemo
          ? b.review.confirmDemo
          : b.review.confirm
      : b.continue;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_22rem] lg:gap-10">
      <div className="min-w-0">
        <Card padding={4} className="sm:p-8">
          <BookingSteps
            label={b.stepsLabel}
            steps={stepOrder.map((s) => b.steps[s])}
            current={index}
          />

          <form
            ref={formRef}
            id="booking-form"
            className="mt-5 sm:mt-8"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (step === 'departure') nextFromDeparture();
              else if (step === 'people') nextFromPeople();
              else if (step === 'contact') nextFromContact();
              else void confirm();
            }}
          >
            <p className="text-sm text-stone-700">{b.stepOf(index + 1, stepOrder.length)}</p>
            <h2 ref={headingRef} tabIndex={-1} className="mt-1 font-display text-3xl font-semibold">
              {title}
            </h2>

            {errors.api ? (
              <p
                ref={apiErrorRef}
                tabIndex={-1}
                role="alert"
                className="mt-4 rounded-card border border-brick-600 bg-brick-100 p-4 font-semibold text-brick-700"
              >
                {errors.api}
              </p>
            ) : null}

            <div className="mt-6">
              {step === 'departure' ? (
                <DepartureStep
                  departures={departures}
                  selectedId={departureId}
                  onSelect={(id) => {
                    setDepartureId(id);
                    setErrors((e) => ({ ...e, departure: undefined }));
                  }}
                  today={today}
                  error={errors.departure}
                />
              ) : null}

              {step === 'people' && departure ? (
                <PeopleStep
                  people={people}
                  onChange={(n) => {
                    setPeople(n);
                    setErrors((e) => ({ ...e, people: undefined }));
                  }}
                  max={cap}
                  groupMin={pkg.groupSize.min}
                  pricePerPerson={pkg.pricePerPerson}
                  error={errors.people}
                />
              ) : null}

              {step === 'contact' ? (
                <ContactStep
                  values={contact}
                  onChange={(field, value) => setContact((c) => ({ ...c, [field]: value }))}
                  errors={errors.contact}
                  summaryRef={summaryRef}
                />
              ) : null}

              {step === 'review' && departure ? (
                <ReviewStep
                  packageTitle={pkg.title}
                  departureDate={departure.startDate}
                  people={people}
                  contact={contact}
                  total={multiplyMoney(pkg.pricePerPerson, people)}
                  onChange={go}
                />
              ) : null}
            </div>

            <div
              className={cn(
                'mt-6 flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4 sm:mt-10 sm:pt-6 lg:flex',
                index > 0 ? 'flex' : 'hidden',
              )}
            >
              {index > 0 ? (
                <Button
                  type="button"
                  variant="secondary"
                  label={b.back}
                  onClick={() => go(stepOrder[index - 1]!)}
                />
              ) : (
                <span />
              )}
              <Button
                type="submit"
                size="lg"
                isLoading={submitting}
                label={submitLabel}
                // Phones and tablets have the bar below instead.
                className="max-lg:hidden"
              />
            </div>
          </form>
        </Card>
        <BookingBar
          label={b.barLabel}
          className="-mx-4 mt-6 sm:-mx-6"
          price={
            validPeople ? (
              <span>
                <span className="block text-sm text-stone-700">
                  {b.total} {b.totalFor(people)}
                </span>
                <span className="block font-display text-lg leading-tight font-semibold tabular-nums sm:text-xl">
                  {formatMoney(multiplyMoney(pkg.pricePerPerson, people))}
                </span>
              </span>
            ) : (
              <PriceTag
                price={pkg.pricePerPerson}
                suffix={t.price.perPerson}
                emptyLabel={t.price.noPackages}
                tone="plain"
              />
            )
          }
        >
          <Button
            type="submit"
            form="booking-form"
            isLoading={submitting}
            label={submitLabel}
            // Fills the row if a long total pushes it onto its own line.
            className={cn(step === 'review' && 'max-sm:grow')}
          />
        </BookingBar>
      </div>
      <div className="lg:sticky lg:top-24">
        <BookingSidebar
          packageTitle={pkg.title}
          agencyName={pkg.agency.name}
          durationDays={pkg.durationDays}
          pricePerPerson={pkg.pricePerPerson}
          departureDate={departure?.startDate ?? null}
          people={peopleSoFar}
        />
      </div>
    </div>
  );
}
