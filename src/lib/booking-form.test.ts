import { describe, expect, it } from 'vitest';
import {
  parseCancellationReason,
  looksLikeCardNumber,
  parseDetailsForm,
  parseNotice,
  parseQuoteForm,
  parseStep,
} from './booking-form';

const id = '0a7c3b1e-5d2f-4c8a-9b6e-1f2d3c4b5a69';
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};

describe('parseQuoteForm', () => {
  it('keeps only the package, date and number of people, never a price', () => {
    const r = parseQuoteForm(
      form({ packageId: id, departureId: id, people: '2', total: '1', pricePerPerson: '1' }),
      10,
    );
    expect(r).toEqual({ ok: true, input: { packageId: id, departureId: id, people: 2 } });
  });

  it('refuses a missing date, a bad number and more than the group allows', () => {
    expect(parseQuoteForm(form({ packageId: id, people: '2' }), 10)).toMatchObject({
      ok: false,
      fieldErrors: { departureId: expect.any(String) },
    });
    for (const people of ['', '0', '1.5', 'two', '-1']) {
      expect(parseQuoteForm(form({ packageId: id, departureId: id, people }), 10)).toMatchObject({
        ok: false,
        fieldErrors: { people: expect.any(String) },
      });
    }
    expect(parseQuoteForm(form({ packageId: id, departureId: id, people: '11' }), 10).ok).toBe(
      false,
    );
  });
});

describe('parseDetailsForm', () => {
  const good = {
    fullName: '  Asha Trekker ',
    email: 'Asha@Example.com',
    phone: '+44 7700 900-123',
    country: 'GB',
    note: 'Vegetarian, please.',
  };

  it('tidies and accepts the lead traveller and the note', () => {
    expect(parseDetailsForm(form(good))).toEqual({
      ok: true,
      traveller: {
        fullName: 'Asha Trekker',
        email: 'asha@example.com',
        phone: '+447700900123',
        country: 'GB',
      },
      note: 'Vegetarian, please.',
    });
  });

  it('marks each bad field and keeps what was typed', () => {
    const r = parseDetailsForm(form({ fullName: 'A', email: 'nope', phone: '12', country: 'XX' }));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.fieldErrors).sort()).toEqual(['country', 'email', 'fullName', 'phone']);
    expect(r.values.email).toBe('nope');
  });

  it('refuses a card number in the note, and a note over 1,000 characters', () => {
    const card = parseDetailsForm(form({ ...good, note: 'my card 4111 1111 1111 1111 exp 12/29' }));
    expect(card).toMatchObject({ ok: false, fieldErrors: { note: expect.stringMatching(/card/) } });
    expect(parseDetailsForm(form({ ...good, note: 'x'.repeat(1001) })).ok).toBe(false);
  });

  it('spots card-like numbers but not dates or phone numbers', () => {
    expect(looksLikeCardNumber('4111-1111-1111-1111')).toBe(true);
    expect(looksLikeCardNumber('arriving 12 March 2027 at 14:30')).toBe(false);
    expect(looksLikeCardNumber('call +977 980000000')).toBe(false);
  });
});

describe('URL values', () => {
  it('accepts only known steps and notices', () => {
    expect(parseStep('review')).toBe('review');
    expect(parseStep('payment')).toBe('date');
    expect(parseNotice('sold_out')).toBe('sold_out');
    expect(parseNotice('<script>')).toBeNull();
  });
});

describe('parseCancellationReason', () => {
  const fd = (reason: string) => {
    const f = new FormData();
    f.set('reason', reason);
    return f;
  };
  it('takes a short reason and refuses an empty one, a long one or a card number', () => {
    expect(parseCancellationReason(fd('  Injured my knee  '))).toEqual({
      ok: true,
      reason: 'Injured my knee',
    });
    expect(parseCancellationReason(fd(' '))).toMatchObject({ ok: false });
    expect(parseCancellationReason(fd('x'.repeat(501)))).toMatchObject({ ok: false });
    expect(parseCancellationReason(fd('refund to 4111 1111 1111 1111'))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/card number/),
    });
  });
});
