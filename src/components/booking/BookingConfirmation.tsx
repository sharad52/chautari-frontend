import { Banner } from '@astryxdesign/core/Banner';
import { Icon } from '@/components/ui/Icon';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { getDictionary } from '@/i18n';
import type { Booking } from '@/types/domain';
import { BookingSummary } from './BookingSummary';
import { CopyNumberButton } from './CopyNumberButton';

export type BookingConfirmationProps = {
  booking: Booking;
  headingRef?: React.Ref<HTMLHeadingElement>;
};

/** Shown after a booking is made: the number to keep, the demo notice and next steps. */
export function BookingConfirmation({ booking: b, headingRef }: BookingConfirmationProps) {
  const t = getDictionary('en');
  const d = t.booking.done;
  return (
    <div>
      <h2 ref={headingRef} tabIndex={-1} className="font-display text-3xl font-semibold">
        {d.title}
      </h2>
      {b.isDemo ? (
        <Banner
          status="warning"
          icon={<Icon name="info" className="size-5" />}
          title={d.demoBanner}
          className="mt-4"
        />
      ) : null}
      <div className="mt-6 rounded-card border-2 border-pipal-700 bg-stone-50 p-4 sm:p-6">
        <p className="text-sm text-stone-700">{d.numberLabel}</p>
        <p
          className="mt-1 font-display text-3xl font-semibold tracking-wider whitespace-nowrap text-pipal-800 sm:text-4xl"
          data-booking-number
        >
          {b.bookingNumber}
        </p>
        <CopyNumberButton value={b.bookingNumber} className="mt-3" />
        <p className="mt-3 text-stone-700">{d.keepNumber}</p>
      </div>
      <BookingSummary booking={b} className="mt-6" />
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink
          href={`/bookings/lookup?number=${encodeURIComponent(b.bookingNumber)}`}
          label={d.lookup}
        />
        <ButtonLink href={`/packages/${b.packageSlug}`} variant="secondary" label={d.another} />
      </div>
    </div>
  );
}
