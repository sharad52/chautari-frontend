import type { Booking } from '@/types/domain';

/** Demo bookings live only in this browser, under one localStorage key. */
export const DEMO_BOOKINGS_KEY = 'chautari:demo-bookings';

export interface BookingStore {
  all(): Booking[];
  add(b: Booking): void;
}

/** A store over any Storage-like object (window.localStorage, or a fake in tests). */
export function createBookingStore(getStorage: () => Storage | null): BookingStore {
  function storage(): Storage {
    const s = getStorage();
    if (!s) {
      throw new Error(
        'Demo bookings need the browser (localStorage). createBooking and lookupBooking cannot run on the server in mock mode.',
      );
    }
    return s;
  }

  return {
    all() {
      const s = getStorage();
      if (!s) return [];
      try {
        const parsed: unknown = JSON.parse(s.getItem(DEMO_BOOKINGS_KEY) ?? '[]');
        return Array.isArray(parsed) ? (parsed as Booking[]) : [];
      } catch {
        return [];
      }
    },
    add(b) {
      const s = storage();
      const list = this.all();
      list.push(b);
      s.setItem(DEMO_BOOKINGS_KEY, JSON.stringify(list));
    },
  };
}

export function browserStorage(): Storage | null {
  return typeof window === 'undefined' ? null : window.localStorage;
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I

export function newBookingNumber(random: (n: number) => Uint8Array = randomBytes): string {
  const bytes = random(6);
  let s = '';
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return `CH-${s}`;
}

function randomBytes(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}
