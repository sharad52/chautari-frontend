import 'server-only';
import { seedId } from '@/server/api/mock/ids';

/**
 * Temporary, until phase (g) moves booking to the server API. Package pages
 * link to booking with the server's departure id; the booking pages still
 * use the sample catalog, whose seeded departures have the same dates under
 * their own ids (the mock's ids are `seedId(sampleId)`). Maps one to the other.
 * A date added in the admin panel has no sample twin, so no date is preselected.
 */
export function sampleDepartureId(
  departures: ReadonlyArray<{ id: string }>,
  requested: string | undefined,
): string | undefined {
  if (!requested) return undefined;
  return departures.find((d) => d.id === requested || seedId(d.id) === requested)?.id;
}
