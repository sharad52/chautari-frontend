import { describe, expect, it } from 'vitest';
import { openDraft, sealDraft, type BookingDraft } from './draft';
import { bookingKey, paymentKey } from './keys';

const secret = 's'.repeat(40);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const id = '0a7c3b1e-5d2f-4c8a-9b6e-1f2d3c4b5a69';

describe('idempotency keys', () => {
  it('are UUIDs, the same for the same visitor and quote, and differ otherwise', () => {
    const a = bookingKey(secret, 'v1', 'q1');
    expect(a).toMatch(uuid);
    expect(bookingKey(secret, 'v1', 'q1')).toBe(a);
    expect(bookingKey(secret, 'v2', 'q1')).not.toBe(a);
    expect(bookingKey(secret, 'v1', 'q2')).not.toBe(a);
    expect(bookingKey('t'.repeat(40), 'v1', 'q1')).not.toBe(a);
  });

  it('give a payment retry a new key and a repeat the same one', () => {
    const first = paymentKey(secret, 'v1', 'HST-7K3M9Q', 0);
    expect(first).toMatch(uuid);
    expect(paymentKey(secret, 'v1', 'HST-7K3M9Q', 0)).toBe(first);
    expect(paymentKey(secret, 'v1', 'HST-7K3M9Q', 1)).not.toBe(first);
    expect(first).not.toBe(bookingKey(secret, 'v1', 'HST-7K3M9Q'));
  });
});

describe('booking draft cookie', () => {
  const draft: BookingDraft = {
    v: 1,
    visitorId: 'v1',
    slug: 'langtang-valley-trek',
    quote: {
      id,
      packageId: id,
      departureId: id,
      people: 2,
      pricePerPerson: { amount: 6200000, currency: 'NPR' },
      total: { amount: 12400000, currency: 'NPR' },
      expiresAt: '2026-12-22T10:15:00.000Z',
    },
    traveller: {
      fullName: 'Asha Trekker',
      email: 'asha@example.com',
      phone: '+447700900123',
      country: 'GB',
    },
  };

  it('round-trips, and hides the details from anyone reading the cookie', () => {
    const sealed = sealDraft(draft, secret);
    expect(openDraft(sealed, secret)).toEqual(draft);
    expect(sealed).not.toContain('Asha');
    expect(Buffer.from(sealed.split('.')[2] ?? '', 'base64url').toString()).not.toContain('Asha');
  });

  it('refuses a changed cookie, another secret, and junk', () => {
    const sealed = sealDraft(draft, secret);
    const [iv, tag, body] = sealed.split('.');
    const bytes = Buffer.from(body ?? '', 'base64url');
    bytes[5] = (bytes[5] ?? 0) ^ 1;
    expect(openDraft(`${iv}.${tag}.${bytes.toString('base64url')}`, secret)).toBeNull();
    expect(openDraft(sealed, 't'.repeat(40))).toBeNull();
    for (const junk of [undefined, '', 'a.b', 'a.b.c', `${sealed}.x`, 'x'.repeat(7000)]) {
      expect(openDraft(junk, secret)).toBeNull();
    }
  });
});
