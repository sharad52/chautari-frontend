import { describe, expect, it } from 'vitest';
import { changedFields, parseDestinationForm, toFormValues } from './destination-form';

const REGION = '0b6c2f9e-4b9a-4c55-9a7e-6f1f0e2d3c4b';
const MEDIA = '1c7d3a0f-5cab-4d66-8b8f-7a2a1f3e4d5c';

function form(fields: Record<string, string | string[]>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const x of [v].flat()) fd.append(k, x);
  return fd;
}

const valid = {
  name: 'Mardi Himal',
  slug: '',
  regionId: REGION,
  summary: 'A short ridge trek with close views of Machapuchare.',
  description: '## Why go\nQuiet trails and **big views**.',
  difficulty: 'moderate',
  'typicalDays.min': '5',
  'typicalDays.max': '7',
  maxAltitudeM: '4500',
  bestSeasons: ['spring', 'autumn'],
  permits: ['ACAP', ' ', 'TIMS'],
  startPoint: 'Kande',
  endPoint: 'Siding',
  'coverImage.mediaId': MEDIA,
  'coverImage.alt': 'Machapuchare at sunrise',
  'gallery.0.mediaId': MEDIA,
  'gallery.0.alt': 'Tea house on the ridge',
  'seo.title': '',
  'seo.description': 'Mardi Himal trek',
};
const carry = { popularity: 12, ogImageId: null };

describe('parseDestinationForm', () => {
  it('turns a filled form into an API input, with the address made from the name', () => {
    const { result } = parseDestinationForm(form(valid), carry);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.input).toMatchObject({
      slug: 'mardi-himal',
      typicalDays: { min: 5, max: 7 },
      maxAltitudeM: 4500,
      bestSeasons: ['spring', 'autumn'],
      permits: ['ACAP', 'TIMS'],
      coverImage: { mediaId: MEDIA, alt: 'Machapuchare at sunrise' },
      gallery: [{ mediaId: MEDIA, alt: 'Tea house on the ridge' }],
      seo: { description: 'Mardi Himal trek' },
      popularity: 12,
      referenceRouteId: null,
    });
    expect(result.input.seo).not.toHaveProperty('title');
  });

  it('reads the chosen route from the form, and none as null', () => {
    const ROUTE = '44444444-4444-4444-8444-444444444444';
    const chosen = parseDestinationForm(form({ ...valid, referenceRouteId: ROUTE }), carry).result;
    expect(chosen.ok && chosen.input.referenceRouteId).toBe(ROUTE);
    const bad = parseDestinationForm(form({ ...valid, referenceRouteId: 'x' }), carry).result;
    expect(bad.ok).toBe(false);
  });

  it('names every missing field in plain words, by its form name', () => {
    const { result } = parseDestinationForm(form({}), carry);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors)).toEqual(
      expect.arrayContaining([
        'name',
        'regionId',
        'summary',
        'difficulty',
        'typicalDays.min',
        'maxAltitudeM',
        'bestSeasons',
        'startPoint',
        'endPoint',
      ]),
    );
    expect(result.fieldErrors.name).toBe('Write at least 2 characters.');
    expect(result.fieldErrors.maxAltitudeM).toBe('This is needed.');
    expect(result.fieldErrors.bestSeasons).toBe('Choose at least 1.');
    expect(Object.values(result.fieldErrors).join(' ')).not.toMatch(/expected|received|Invalid/);
  });

  it('keeps what was typed, so nothing is lost on an error', () => {
    const { values } = parseDestinationForm(
      form({ ...valid, maxAltitudeM: 'high', 'gallery.0.alt': 'x' }),
      carry,
    );
    expect(values.maxAltitudeM).toBe('high');
    expect(values.gallery).toEqual([{ mediaId: MEDIA, alt: 'x' }]);
    expect(values.permits).toEqual(['ACAP', 'TIMS']);
  });

  it('reports gallery and range errors on the right field', () => {
    const { result } = parseDestinationForm(
      form({ ...valid, 'gallery.0.alt': 'x', 'typicalDays.min': '9', 'typicalDays.max': '3' }),
      carry,
    );
    if (result.ok) throw new Error('expected errors');
    expect(result.fieldErrors['gallery.0.alt']).toBe('Describe the image in a few words');
    expect(result.fieldErrors['typicalDays.max']).toBe('Must be at least the minimum');
  });

  it('refuses HTML and unsafe links in the description', () => {
    const html = parseDestinationForm(
      form({ ...valid, description: '<script>x</script>' }),
      carry,
    ).result;
    expect(html.ok ? null : html.fieldErrors.description).toBe('HTML is not allowed');
    const link = parseDestinationForm(
      form({ ...valid, description: '[x](javascript:alert(1))' }),
      carry,
    ).result;
    expect(link.ok ? null : link.fieldErrors.description).toMatch(/Links must be/);
  });

  it('keeps gallery order by index and ignores empty slots', () => {
    const { values } = parseDestinationForm(
      form({
        ...valid,
        'gallery.0.mediaId': MEDIA,
        'gallery.2.mediaId': REGION,
        'gallery.2.alt': 'Second photo',
        'gallery.1.mediaId': '',
      }),
      carry,
    );
    expect(values.gallery.map((g) => g.mediaId)).toEqual([MEDIA, REGION]);
  });
});

describe('toFormValues and changedFields', () => {
  it('round-trips a record and lists what someone else changed', () => {
    const record = {
      name: 'Langtang',
      slug: 'langtang',
      regionId: REGION,
      summary: 's'.repeat(20),
      description: '',
      difficulty: 'easy' as const,
      typicalDays: { min: 7, max: 9 },
      maxAltitudeM: 3870,
      bestSeasons: ['spring' as const],
      permits: [],
      startPoint: 'A',
      endPoint: 'B',
      coverImage: null,
      gallery: [],
      seo: {},
    };
    const mine = toFormValues(record);
    expect(mine.typicalDaysMin).toBe('7');
    expect(
      changedFields(mine, toFormValues({ ...record, name: 'Langtang Valley', maxAltitudeM: 3900 })),
    ).toEqual(['name', 'maxAltitudeM']);
  });
});
