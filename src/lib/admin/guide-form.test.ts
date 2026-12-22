import { describe, expect, it } from 'vitest';
import { emptyGuideForm, parseGuideForm, toGuideFormValues } from './guide-form';

const DEST = '11111111-1111-4111-8111-111111111111';
const MEDIA = '22222222-2222-4222-8222-222222222222';

function form(fields: Record<string, string | string[]>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    for (const x of Array.isArray(v) ? v : [v]) fd.append(k, x);
  }
  return fd;
}

const valid = {
  name: 'Pemba Sherpa',
  slug: '',
  'photo.mediaId': MEDIA,
  'photo.alt': 'Pemba at Namche',
  bio: 'Grew up in **Khumjung**.',
  languages: ['ne', 'en'],
  yearsExperience: '12',
  destinationIds: [DEST],
  availability: 'limited',
  availabilityNote: 'Free from October',
  licenceNumber: ' TG-1234 ',
  'contact.phone': '+977 981-234 5678',
  'contact.email': '',
};

describe('parseGuideForm', () => {
  it('reads a filled form, makes the address from the name and tidies the phone number', () => {
    const { result } = parseGuideForm(form(valid));
    expect(result).toEqual({
      ok: true,
      input: {
        name: 'Pemba Sherpa',
        slug: 'pemba-sherpa',
        photo: { mediaId: MEDIA, alt: 'Pemba at Namche' },
        bio: 'Grew up in **Khumjung**.',
        languages: ['ne', 'en'],
        yearsExperience: 12,
        destinationIds: [DEST],
        availability: 'limited',
        availabilityNote: 'Free from October',
        licenceNumber: 'TG-1234',
        contact: { phone: '+9779812345678' },
      },
    });
  });

  it('keeps private fields empty when left empty', () => {
    const { result } = parseGuideForm(
      form({ ...valid, licenceNumber: '', 'contact.phone': '', 'contact.email': '' }),
    );
    expect(result.ok && result.input.licenceNumber).toBeNull();
    expect(result.ok && result.input.contact).toEqual({});
  });

  it('names each problem by its form field', () => {
    const { result, values } = parseGuideForm(
      form({
        ...valid,
        name: 'P',
        languages: [],
        yearsExperience: 'ten',
        'contact.phone': '9812345678',
        'contact.email': 'not-an-email',
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors).sort()).toEqual([
      'contact.email',
      'contact.phone',
      'languages',
      'name',
      'slug',
      'yearsExperience',
    ]);
    expect(result.fieldErrors['contact.phone']).toMatch(/country code/);
    // What was typed comes back as typed.
    expect(values.yearsExperience).toBe('ten');
    expect(values.phone).toBe('9812345678');
  });

  it('round-trips a stored guide', () => {
    const stored = {
      slug: 'pemba-sherpa',
      name: 'Pemba Sherpa',
      photo: null,
      bio: '',
      languages: ['ne'],
      yearsExperience: 3,
      destinationIds: [],
      availability: 'available' as const,
      availabilityNote: '',
      licenceNumber: null,
      contact: { email: 'pemba@example.com' },
    };
    const values = toGuideFormValues(stored);
    expect(values).toMatchObject({ licenceNumber: '', phone: '', email: 'pemba@example.com' });
    expect(emptyGuideForm.availability).toBe('available');
  });
});
