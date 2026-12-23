import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { getDictionary } from '@/i18n';
import type { BookingStatus } from '@/lib/schemas';

const TONE: Record<BookingStatus, BadgeTone> = {
  pending_payment: 'marigold',
  pending_confirmation: 'marigold',
  confirmed: 'green',
  cancellation_requested: 'marigold',
  cancelled: 'neutral',
  declined: 'brick',
  expired: 'neutral',
};

/** A booking's status in words, with a tone that never carries the meaning alone. */
export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <Badge label={getDictionary('en').bookingFlow.status[status]} tone={TONE[status]} />;
}
