import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/ButtonLink';

export type BookingBarProps = {
  /** Accessible name of the bar. */
  label: string;
  /** The price, usually a PriceTag. */
  price: ReactNode;
  action: string;
  href: string;
};

/**
 * Price and booking button pinned to the bottom of phones and tablets. Put it
 * last inside the box it should follow: it stops where that box ends.
 * globals.css keeps focused elements clear of it.
 */
export function BookingBar({ label, price, action, href }: BookingBarProps) {
  return (
    <section
      aria-label={label}
      data-booking-bar
      className="sticky bottom-0 z-35 border-t border-stone-300 bg-stone-25 lg:hidden"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {price}
        <ButtonLink href={href} label={action} className="shrink-0" />
      </div>
    </section>
  );
}
