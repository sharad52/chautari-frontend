import { z } from 'zod';
import { bookingSchema } from '@/lib/api/http/schemas';
import type { Booking } from '@/types/domain';

/**
 * Keeps an unfinished booking through a reload or the Back button. It lives in
 * sessionStorage: this browser tab only, gone when the tab closes. The booking
 * steps clear it once the booking is made. Contact details never go in the URL.
 */
const draftSchema = z.object({
  departureId: z.string().max(80).nullable(),
  // Null when the number box was left empty.
  people: z.number().int().min(1).max(50).nullable().catch(null),
  contact: z.object({
    name: z.string().max(1000),
    email: z.string().max(1000),
    phone: z.string().max(1000),
    nationality: z.string().max(1000),
    note: z.string().max(1000),
  }),
});
export type BookingDraft = z.infer<typeof draftSchema>;

export const bookingSteps = ['departure', 'people', 'contact', 'review'] as const;
export type BookingStep = (typeof bookingSteps)[number];
/** What the URL can ask for: a step, or the confirmation. */
export type BookingView = BookingStep | 'done';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const draftKey = (slug: string) => `booking-draft:${slug}`;
const doneKey = (slug: string) => `booking-done:${slug}`;

/** Storage can be blocked by the browser. The booking then works, without being kept. */
function attempt<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

function read<T>(store: Store, key: string, schema: z.ZodType<T>): T | null {
  return attempt(() => {
    const parsed = schema.safeParse(JSON.parse(store.getItem(key) ?? 'null'));
    return parsed.success ? parsed.data : null;
  });
}

export function bookingMemory(slug: string, getStore: () => Store = () => window.sessionStorage) {
  return {
    loadDraft: (): BookingDraft | null =>
      attempt(() => read(getStore(), draftKey(slug), draftSchema)),
    saveDraft: (draft: BookingDraft) =>
      void attempt(() => getStore().setItem(draftKey(slug), JSON.stringify(draft))),
    clearDraft: () => void attempt(() => getStore().removeItem(draftKey(slug))),

    loadFinished: (): Booking | null =>
      attempt(() => read(getStore(), doneKey(slug), bookingSchema)),
    /** The number, trip and total are kept for a reload. The contact details are not. */
    saveFinished: (booking: Booking) =>
      void attempt(() =>
        getStore().setItem(
          doneKey(slug),
          JSON.stringify({
            ...booking,
            contact: { name: '', email: '', phone: '', nationality: '' },
          }),
        ),
      ),
  };
}

export function parseBookingView(value: string | null): BookingView {
  if (value === 'done') return 'done';
  return bookingSteps.find((s) => s === value) ?? 'departure';
}

/** The query string for a view. `departure` goes: from here on the draft holds the date. */
export function bookingSearch(current: string, view: BookingView): string {
  const params = new URLSearchParams(current);
  params.delete('departure');
  if (view === 'departure') params.delete('step');
  else params.set('step', view);
  const search = params.toString();
  return search ? `?${search}` : '';
}
