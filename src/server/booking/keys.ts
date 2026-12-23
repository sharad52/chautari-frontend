import 'server-only';
import { createHmac } from 'node:crypto';

/**
 * Idempotency keys made on the server, never in the browser (plan decision G4).
 * A keyed hash of who is booking and what, so a refresh, Back, a double click
 * or a second tab on the same quote all send the same key, and the backend
 * answers with the same booking instead of making another.
 */

function uuidFrom(secret: string, label: string): string {
  const b = createHmac('sha256', secret).update(`hst-idempotency:v1:${label}`).digest();
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40; // version 4 layout, as the contract asks for a UUID
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const h = b.subarray(0, 16).toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** One booking per visitor and quote. */
export function bookingKey(secret: string, visitorId: string, quoteId: string): string {
  return uuidFrom(secret, `booking:${visitorId}:${quoteId}`);
}

/**
 * One checkout per visitor, booking and attempt. `attempt` counts the payments
 * that already ended without paying, so a retry after a failure gets a new key
 * while going Back to the payment page reuses the open checkout.
 */
export function paymentKey(
  secret: string,
  visitorId: string,
  bookingNumber: string,
  attempt: number,
): string {
  return uuidFrom(secret, `payment:${visitorId}:${bookingNumber}:${attempt}`);
}
