'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { Card } from '@/components/ui/Card';
import { getDictionary } from '@/i18n';
import type { PackageDetail } from '@/lib/api/types';
import { bookingMemory, parseBookingView } from '@/lib/booking-draft';
import { BookingWizard, bookingPath } from './BookingWizard';

export type BookingFlowProps = {
  pkg: PackageDetail;
  /** Pre-selected from ?departure= on the "Book this date" links. */
  initialDepartureId?: string;
  /** The URL names a later step: wait for the saved answers instead of flashing step 1. */
  isReturning?: boolean;
  isDemo: boolean;
};

const noopSubscribe = () => () => {};

/**
 * Reads what this tab remembers of the booking, then starts the wizard with it.
 * The server cannot see that, so the wizard starts over once when there is any.
 */
export function BookingFlow({
  pkg,
  initialDepartureId,
  isReturning = false,
  isDemo,
}: BookingFlowProps) {
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const { saved, linkedDepartureId } = useMemo(() => {
    const linked = initialDepartureId ?? null;
    if (!hydrated) return { saved: null, linkedDepartureId: linked };
    const memory = bookingMemory(pkg.slug);
    const { pathname, search } = window.location;
    // While moving here from another page, the address is still the old page's.
    const query = pathname === bookingPath(pkg.slug) ? new URLSearchParams(search) : null;
    const draft = memory.loadDraft();
    const finished = memory.loadFinished();
    const view = parseBookingView(query?.get('step') ?? null);
    return {
      saved: draft || finished || view !== 'departure' ? { draft, finished, view } : null,
      // The server has read ?departure= already (and mapped it to the sample
      // catalog until phase g): use its answer, and none once the address drops it.
      linkedDepartureId: query && !query.has('departure') ? null : linked,
    };
  }, [hydrated, initialDepartureId, pkg.slug]);

  if (!hydrated && isReturning) {
    return (
      <Card padding={4} className="min-h-96 sm:p-8">
        <p role="status" className="text-lg text-stone-700">
          {getDictionary('en').booking.restoring}
        </p>
      </Card>
    );
  }

  return (
    <BookingWizard
      key={saved ? 'saved' : 'new'}
      pkg={pkg}
      linkedDepartureId={linkedDepartureId}
      saved={saved}
      isDemo={isDemo}
      isLive={hydrated}
    />
  );
}
