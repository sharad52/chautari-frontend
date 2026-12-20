import { describe, expect, it } from 'vitest';
import type { Booking } from '@/types/domain';
import { bookingMemory, bookingSearch, parseBookingView, type BookingDraft } from './booking-draft';

function fakeStore() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

const draft: BookingDraft = {
  departureId: 'dep-1',
  people: 2,
  contact: {
    name: 'Asha Trekker',
    email: 'asha@example.com',
    phone: '+44 7700 900123',
    nationality: 'British',
    note: '',
  },
};

const booking: Booking = {
  bookingNumber: 'CH-7K3M9Q',
  packageId: 'p',
  departureId: 'dep-1',
  packageSlug: 'langtang',
  packageTitle: 'Langtang',
  departureDate: '2027-03-05',
  people: 2,
  total: { amount: 12400000, currency: 'NPR' },
  contact: draft.contact,
  status: 'pending_confirmation',
  createdAt: '2026-12-20T10:00:00.000Z',
  isDemo: true,
};

describe('bookingMemory', () => {
  it('gives back the draft of the same package only', () => {
    const store = fakeStore();
    bookingMemory('langtang', () => store).saveDraft(draft);
    expect(bookingMemory('langtang', () => store).loadDraft()).toEqual(draft);
    expect(bookingMemory('everest', () => store).loadDraft()).toBeNull();
    bookingMemory('langtang', () => store).clearDraft();
    expect(store.data.size).toBe(0);
  });

  it('keeps a finished booking without any contact details', () => {
    const store = fakeStore();
    const memory = bookingMemory('langtang', () => store);
    memory.saveFinished(booking);
    const stored = [...store.data.values()].join();
    for (const secret of ['Asha', 'asha@example.com', '7700', 'British']) {
      expect(stored).not.toContain(secret);
    }
    expect(memory.loadFinished()?.bookingNumber).toBe('CH-7K3M9Q');
  });

  it('keeps the rest of a draft when the number of people was left empty', () => {
    const store = fakeStore();
    const memory = bookingMemory('langtang', () => store);
    memory.saveDraft({ ...draft, people: NaN });
    expect(memory.loadDraft()).toEqual({ ...draft, people: null });
  });

  it('ignores damaged data and blocked storage', () => {
    const store = fakeStore();
    store.setItem('booking-draft:langtang', '{"people":');
    expect(bookingMemory('langtang', () => store).loadDraft()).toBeNull();
    store.setItem('booking-draft:langtang', '{"people":2}');
    expect(bookingMemory('langtang', () => store).loadDraft()).toBeNull();

    const blocked = bookingMemory('langtang', () => {
      throw new Error('SecurityError');
    });
    expect(blocked.loadDraft()).toBeNull();
    expect(() => blocked.saveDraft(draft)).not.toThrow();
  });
});

describe('the step in the URL', () => {
  it('reads known steps and falls back to the first', () => {
    expect(parseBookingView('contact')).toBe('contact');
    expect(parseBookingView('done')).toBe('done');
    expect(parseBookingView('constructor')).toBe('departure');
    expect(parseBookingView(null)).toBe('departure');
  });

  it('holds the step and nothing else of the booking', () => {
    expect(bookingSearch('?departure=dep-1', 'people')).toBe('?step=people');
    expect(bookingSearch('?step=people', 'departure')).toBe('');
    expect(bookingSearch('?ref=mail', 'review')).toBe('?ref=mail&step=review');
  });
});
