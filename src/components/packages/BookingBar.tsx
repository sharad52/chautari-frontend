import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type BookingBarProps = {
  /** Accessible name of the bar. */
  label: string;
  /** The price, usually a PriceTag. */
  price: ReactNode;
  /** The button. */
  children: ReactNode;
  className?: string;
};

/**
 * Price and booking button pinned to the bottom of phones and tablets. Put it
 * last inside the box it should follow: it stops where that box ends.
 * globals.css keeps focused elements clear of it.
 */
export function BookingBar({ label, price, children, className }: BookingBarProps) {
  return (
    <section
      aria-label={label}
      data-booking-bar
      className={cn(
        'sticky bottom-0 z-35 border-t border-stone-300 bg-stone-25 lg:hidden',
        className,
      )}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
        {price}
        {children}
      </div>
    </section>
  );
}
