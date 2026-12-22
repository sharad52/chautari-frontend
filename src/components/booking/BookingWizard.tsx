'use client';

import { useEffect, useRef, useState } from 'react';
import { BookingBar } from '@/components/packages/BookingBar';
import { PriceTag } from '@/components/packages/PriceTag';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { getApi, isApiError } from '@/lib/api';
import type { PackageDetail } from '@/lib/api/types';
import {
  bookingMemory,
  bookingSearch,
  bookingSteps,
  parseBookingView,
  type BookingDraft,
  type BookingStep,
  type BookingView,
} from '@/lib/booking-draft';
import {
  canBook,
  departureBlockReason,
  maxPeople,
  smallestParty,
  type BookingBlockReason,
} from '@/lib/booking-rules';
import { cn } from '@/lib/cn';
import { formatDate, todayInNepal } from '@/lib/dates';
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

export const bookingPath = (slug: string) => `/packages/${slug}/book`;

const defaultPeople = 1;
const emptyContact: ContactValues = { name: '', email: '', phone: '', nationality: '', note: '' };

/** What this tab remembers, read once before the wizard starts. */
export type SavedBooking = {
  draft: BookingDraft | null;
  finished: Booking | null;
  view: BookingView;
};

export type BookingWizardProps = {
  pkg: PackageDetail;
  /** The date asked for in the link, if any. It wins over the saved one. */
  linkedDepartureId: string | null;
  saved: SavedBooking | null;
  isDemo: boolean;
  /** False on the server and until the saved booking was read, so nothing overwrites it. */
  isLive: boolean;
};

/**
 * The booking wizard. Rules are checked here for quick feedback and again by
 * the API, which has the final say. Focus moves to each new step's heading.
 *
 * The step is in the URL, so Back goes one step back, and the answers are kept
 * in this tab (lib/booking-draft), so a reload loses nothing.
 */
export function BookingWizard({
  pkg,
  linkedDepartureId,
  saved,
  isDemo,
  isLive,
}: BookingWizardProps) {
  const t = getDictionary('en');
  const b = t.booking;
  const [today] = useState(() => todayInNepal());
  const [departures, setDepartures] = useState<Departure[]>(pkg.departures);
  const wantedId = linkedDepartureId ?? saved?.draft?.departureId ?? null;
  const [start] = useState(() => {
    const d = pkg.departures.find((x) => x.id === wantedId);
    const date = d && departureBlockReason(d, today) === null ? d : null;
    const startView: BookingView = saved?.view ?? 'departure';
    // "Book this date" has answered the first question already.
    const skipsDate = date !== null && linkedDepartureId !== null && startView === 'departure';
    const savedPeople = saved?.draft?.people ?? defaultPeople;
    const room = skipsDate ? Math.max(1, maxPeople(date, pkg)) : Infinity;
    return {
      departureId: date?.id ?? null,
      view: skipsDate ? ('people' as const) : startView,
      people: Math.min(savedPeople, room),
      notice: savedPeople > room ? b.peopleReduced(savedPeople, room) : undefined,
    };
  });
  // What the URL asks for. The step shown can be an earlier one: see `step` below.
  const [view, setView] = useState<BookingView>(start.view);
  const [departureId, setDepartureId] = useState(start.departureId);
  const [people, setPeople] = useState(start.people);
  const [peopleNotice, setPeopleNotice] = useState(start.notice);
  // Set by "Change" on the last step: the changed step then leads straight back to it.
  const [returnsToReview, setReturnsToReview] = useState(false);
  const [contact, setContact] = useState<ContactValues>(saved?.draft?.contact ?? emptyContact);
  const [errors, setErrors] = useState<{
    departure?: string;
    people?: string;
    contact: Partial<Record<ContactField, string>>;
    api?: string;
  }>(() => ({
    contact: {},
    // The date in the link or the saved booking has gone: say so instead of dropping it.
    departure: wantedId !== null && departureId === null ? b.dateGone : undefined,
  }));
  const [submitting, setSubmitting] = useState(false);
  const [booking, setBooking] = useState<Booking | null>(saved?.finished ?? null);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const apiErrorRef = useRef<HTMLParagraphElement>(null);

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

  // Keep the answers in this tab. Back at the starting values (as after a booking
  // is made), there is nothing to keep and the saved copy goes.
  useEffect(() => {
    if (!isLive) return;
    const memory = bookingMemory(pkg.slug);
    const untouched =
      departureId === null &&
      people === defaultPeople &&
      Object.values(contact).every((v) => v === '');
    if (untouched) memory.clearDraft();
    else memory.saveDraft({ departureId, people, contact });
  }, [isLive, pkg.slug, departureId, people, contact]);

  // The browser's Back and Forward buttons move between steps.
  useEffect(() => {
    function onPopState() {
      if (window.location.pathname !== bookingPath(pkg.slug)) return;
      setErrors({ contact: {} });
      setPeopleNotice(undefined);
      setReturnsToReview(false);
      setView(parseBookingView(new URLSearchParams(window.location.search).get('step')));
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [pkg.slug]);

  const departure = departures.find((d) => d.id === departureId) ?? null;
  const cap = departure ? maxPeople(departure, pkg) : 0;
  const dateIsOpen = departure !== null && departureBlockReason(departure, today) === null;
  const peopleRule = departure ? canBook(departure, pkg, people, today) : null;

  // Never show a step whose earlier answers are missing or no longer valid, for
  // example after typing ?step=review or when the date sold out meanwhile.
  const wantedIndex = view === 'done' ? 0 : bookingSteps.indexOf(view);
  const contactIsValid = bookingContactSchema.safeParse({
    ...contact,
    note: contact.note || undefined,
  }).success;
  const reachable = !dateIsOpen ? 0 : !peopleRule?.ok ? 1 : !contactIsValid ? 2 : 3;
  const index = Math.min(wantedIndex, reachable);
  const step: BookingStep = bookingSteps[index]!;
  const finished = view === 'done' ? booking : null;

  function ruleMessage(reason: BookingBlockReason, d: Departure): string {
    const text = b.rules[reason];
    return typeof text === 'function' ? text(smallestParty(d, pkg)) : text;
  }

  // Sent back because an earlier answer stopped being valid: say why.
  const departureError =
    errors.departure ?? (departure !== null && !dateIsOpen ? b.dateGone : undefined);
  const peopleError =
    errors.people ??
    (wantedIndex > 1 && index === 1 && departure && peopleRule && !peopleRule.ok
      ? ruleMessage(peopleRule.reason, departure)
      : undefined);

  // Move focus to the new step's heading (or the confirmation) when it changes.
  // Starts as the first one shown, so the page does not take focus on load (a ref,
  // so dev-mode double effects stay quiet).
  const shown = finished ? 'done' : step;
  const focusedStep = useRef<string>(shown);
  useEffect(() => {
    if (focusedStep.current === shown) return;
    focusedStep.current = shown;
    headingRef.current?.focus();
  }, [shown]);

  /** After a failed step: let the message render, then focus the field it is about. */
  function focusField(selector: string) {
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(selector)?.focus());
  }

  /** The date now lives in the saved answers, so it leaves the URL (it may change later). */
  function tidyUrl(current: BookingView) {
    const { search, pathname } = window.location;
    window.history.replaceState(null, '', pathname + bookingSearch(search, current));
  }

  function go(next: BookingStep) {
    setErrors((e) => ({ ...e, api: undefined }));
    tidyUrl(step);
    if (next !== step) {
      const { search, pathname } = window.location;
      window.history.pushState(null, '', pathname + bookingSearch(search, next));
    }
    if (next === 'review') setReturnsToReview(false);
    setView(next);
  }

  function nextFromDeparture() {
    if (!departure || departureBlockReason(departure, today) !== null) {
      setErrors((e) => ({ ...e, departure: b.departureRequired }));
      focusField('input[name="departure"]:enabled');
      return;
    }
    const room = Math.max(1, cap);
    setPeopleNotice(people > room ? b.peopleReduced(people, room) : undefined);
    if (people > room) setPeople(room);
    const rule = canBook(departure, pkg, people, today);
    setErrors((e) => ({
      ...e,
      departure: undefined,
      // Coming from the last step, the number was already given: say if it no longer fits.
      people:
        returnsToReview && !rule.ok && people <= room
          ? ruleMessage(rule.reason, departure)
          : undefined,
    }));
    go(returnsToReview && rule.ok ? 'review' : 'people');
  }

  function nextFromPeople() {
    if (!departure) return go('departure');
    const rule = canBook(departure, pkg, people, today);
    if (!rule.ok) {
      setErrors((e) => ({ ...e, people: ruleMessage(rule.reason, departure) }));
      focusField('#people');
      return;
    }
    setErrors((e) => ({ ...e, people: undefined }));
    setPeopleNotice(undefined);
    go(returnsToReview ? 'review' : 'contact');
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

  function changeContact(field: ContactField, value: string) {
    setContact((c) => ({ ...c, [field]: value }));
    // An error goes as soon as the answer is right.
    const isRight = bookingContactSchema.shape[field].safeParse(value.trim()).success;
    if (errors.contact[field] && isRight) {
      setErrors((e) => {
        const rest = { ...e.contact };
        delete rest[field];
        return { ...e, contact: rest };
      });
    }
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
      bookingMemory(pkg.slug).saveFinished(created);
      setBooking(created);
      // Takes the place of the review step, so Back cannot send the booking twice.
      tidyUrl('done');
      setView('done');
      // Forget the answers, contact details included (this clears the saved copy too).
      setDepartureId(null);
      setPeople(defaultPeople);
      setContact(emptyContact);
      setPeopleNotice(undefined);
      setReturnsToReview(false);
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
        setReturnsToReview(true);
        go(dateGone ? 'departure' : 'people');
      } else {
        requestAnimationFrame(() => apiErrorRef.current?.focus());
      }
      setErrors((e) => ({ ...e, api: t.apiErrors[code] }));
    } finally {
      setSubmitting(false);
    }
  }

  if (finished) {
    return (
      <Card padding={4} className="mx-auto max-w-3xl sm:p-8">
        <BookingConfirmation booking={finished} headingRef={headingRef} />
      </Card>
    );
  }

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
      : returnsToReview
        ? b.saveAndReview
        : b.continue;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_22rem] lg:gap-10">
      <div className="min-w-0">
        <Card padding={4} className="sm:p-8">
          <BookingSteps
            label={b.stepsLabel}
            steps={bookingSteps.map((s) => b.steps[s])}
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
            <p className="text-sm text-stone-700">{b.stepOf(index + 1, bookingSteps.length)}</p>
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
                  groupSize={pkg.groupSize}
                  selectedId={departureId}
                  onSelect={(id) => {
                    setDepartureId(id);
                    tidyUrl('departure');
                    setErrors((e) => ({ ...e, departure: undefined }));
                  }}
                  today={today}
                  error={departureError}
                />
              ) : null}

              {step === 'people' && departure ? (
                <>
                  <p className="mb-4 flex flex-wrap items-center gap-x-3">
                    <span>
                      {b.summary.date}:{' '}
                      <time dateTime={departure.startDate} className="font-semibold">
                        {formatDate(departure.startDate)}
                      </time>
                    </span>
                    <button
                      type="button"
                      className="min-h-11 rounded-control font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                      onClick={() => go('departure')}
                    >
                      {b.changeDate}
                    </button>
                  </p>
                  <PeopleStep
                    people={people}
                    onChange={(n) => {
                      setPeople(n);
                      setPeopleNotice(undefined);
                      setErrors((e) => ({ ...e, people: undefined }));
                    }}
                    max={cap}
                    min={smallestParty(departure, pkg)}
                    pricePerPerson={pkg.pricePerPerson}
                    notice={peopleNotice}
                    error={peopleError}
                  />
                </>
              ) : null}

              {step === 'contact' ? (
                <ContactStep
                  values={contact}
                  onChange={changeContact}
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
                  onChange={(s) => {
                    setReturnsToReview(true);
                    go(s);
                  }}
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
                  onClick={() => go(bookingSteps[index - 1]!)}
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
