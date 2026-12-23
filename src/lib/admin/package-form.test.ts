import { describe, expect, it } from 'vitest';
import { parsePackageForm, toPackageFormValues } from './package-form';

const D = '11111111-1111-4111-8111-111111111111';
const R = '22222222-2222-4222-8222-222222222222';
const G1 = '33333333-3333-4333-8333-333333333333';
const G2 = '44444444-4444-4444-8444-444444444444';

function form(fields: Record<string, string | string[]>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    for (const x of Array.isArray(v) ? v : [v]) fd.append(k, x);
  }
  return fd;
}

const valid = {
  title: 'Langtang in eight days',
  slug: '',
  destinationId: D,
  routeId: R,
  durationDays: '8',
  'pricePerPerson.amount': '1,250.50',
  'pricePerPerson.currency': 'USD',
  'groupSize.min': '2',
  'groupSize.max': '10',
  included: ['Permits', ' ', 'Guide'],
  notIncluded: ['Flights'],
  cancellationPolicy: 'Full refund up to **30 days** before.',
  leadGuideId: G2,
  guideIds: [G1, G2],
  'seo.title': '',
  'seo.description': '',
};
const carry = { ogImageId: null };

describe('parsePackageForm', () => {
  it('turns the typed price into integer minor units and puts the lead guide first', () => {
    const { result } = parsePackageForm(form(valid), carry);
    expect(result).toEqual({
      ok: true,
      input: expect.objectContaining({
        slug: 'langtang-in-eight-days',
        durationDays: 8,
        pricePerPerson: { amount: 125050, currency: 'USD' },
        groupSize: { min: 2, max: 10 },
        included: ['Permits', 'Guide'],
        guideIds: [G2, G1],
        seo: {},
      }),
    });
  });

  it('ignores any price amount sent in another shape', () => {
    const { result } = parsePackageForm(
      form({
        ...valid,
        'pricePerPerson.amount': '99',
        price: '1',
        amount: '1',
        'pricePerPerson.minor': '1',
      }),
      carry,
    );
    expect(result.ok && result.input.pricePerPerson).toEqual({ amount: 9900, currency: 'USD' });
  });

  it('says why a price was refused, on the price field', () => {
    const cases: Array<[string, RegExp]> = [
      ['1250.505', /two decimals/],
      ['1e3', /Write the price/],
      ['-5', /Write the price/],
      ['2000000', /at most/],
      ['', /This is needed/],
    ];
    for (const [text, message] of cases) {
      const { result, values } = parsePackageForm(
        form({ ...valid, 'pricePerPerson.amount': text }),
        carry,
      );
      expect(result.ok, text).toBe(false);
      if (!result.ok) expect(result.fieldErrors['pricePerPerson.amount'], text).toMatch(message);
      expect(values.price).toBe(text);
    }
  });

  it('refuses a currency other than NPR or USD, and a group whose minimum is above its maximum', () => {
    const { result } = parsePackageForm(
      form({
        ...valid,
        'pricePerPerson.currency': 'EUR',
        'groupSize.min': '9',
        'groupSize.max': '3',
      }),
      carry,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors)).toEqual(
      expect.arrayContaining(['pricePerPerson.currency', 'groupSize.max']),
    );
  });

  it('shows a stored price the way the owner types it', () => {
    const values = toPackageFormValues({
      slug: 'x-y',
      title: 'A package',
      destinationId: D,
      routeId: R,
      guideIds: [G2, G1],
      durationDays: 8,
      pricePerPerson: { amount: 18500000, currency: 'NPR' },
      groupSize: { min: 1, max: 12 },
    });
    expect(values).toMatchObject({
      price: '185000',
      currency: 'NPR',
      leadGuideId: G2,
      guideIds: [G1],
    });
  });
});
