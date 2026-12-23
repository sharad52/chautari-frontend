import { describe, expect, it } from 'vitest';
import { parseTestimonialForm, toTestimonialFormValues } from './testimonial-form';

const quote = 'Our guide Pemba made every long day feel easy. We would go again tomorrow.';
const base = { authorName: 'Anna K.', authorCountry: 'DE', quote, tripMonth: '2026-10' };
const form = (f: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(f)) fd.set(k, v);
  return fd;
};
const TODAY = '2026-12-23';

describe('parseTestimonialForm', () => {
  it('saves a draft without consent or rating', () => {
    const { result } = parseTestimonialForm(form(base), TODAY);
    expect(result.ok && result.input).toMatchObject({
      authorName: 'Anna K.',
      rating: null,
      consent: null,
      destinationId: null,
      packageId: null,
    });
  });

  it('keeps consent only with both its date and how it was given', () => {
    const ok = parseTestimonialForm(
      form({ ...base, 'consent.givenAt': '2026-11-02', 'consent.method': 'email', rating: '5' }),
      TODAY,
    ).result;
    expect(ok.ok && ok.input).toMatchObject({
      consent: { givenAt: '2026-11-02', method: 'email' },
      rating: 5,
    });

    const half = parseTestimonialForm(
      form({ ...base, 'consent.givenAt': '2026-11-02' }),
      TODAY,
    ).result;
    expect(half.ok ? [] : Object.keys(half.fieldErrors)).toEqual(['consent.method']);
  });

  it('refuses a trek month or a consent date in the future', () => {
    const { result } = parseTestimonialForm(
      form({
        ...base,
        tripMonth: '2027-01',
        'consent.givenAt': '2026-12-24',
        'consent.method': 'form',
      }),
      TODAY,
    );
    expect(result.ok ? [] : Object.keys(result.fieldErrors).sort()).toEqual([
      'consent.givenAt',
      'tripMonth',
    ]);
  });

  it('round-trips stored values', () => {
    expect(
      toTestimonialFormValues({
        ...base,
        rating: 4,
        consent: { givenAt: '2026-11-02', method: 'written' },
      }),
    ).toMatchObject({
      rating: '4',
      consentGivenAt: '2026-11-02',
      consentMethod: 'written',
      photo: null,
    });
  });
});
