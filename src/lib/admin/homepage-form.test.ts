import { describe, expect, it } from 'vitest';
import { homepageSectionTypes } from '@/lib/schemas';
import { parseSectionForm } from './homepage-form';

const MEDIA = '5b6c7d8e-1f2a-4b3c-8d4e-5f6a7b8c9d0e';
const ID = '7d0d9a3e-5b7a-4c39-9f0e-2a4f8f1b6c01';

const fd = (f: Record<string, string | string[]>) => {
  const d = new FormData();
  for (const [k, v] of Object.entries(f)) for (const x of [v].flat()) d.append(k, x);
  return d;
};

/** One valid form for each section type. */
const valid: Record<(typeof homepageSectionTypes)[number], Record<string, string | string[]>> = {
  hero: {
    title: 'Trek Nepal with the price up front',
    'image.mediaId': MEDIA,
    'image.alt': 'Annapurna South at sunrise',
    'popularSearches.0.label': 'Everest',
    'popularSearches.0.href': '/destinations?region=everest',
  },
  nextDepartures: { title: 'Next departures', limit: '3' },
  valueProps: {
    title: 'Why book here',
    'items.0.title': 'Clear prices',
    'items.0.body': 'Shown first.',
  },
  popularDestinations: { title: 'Popular treks', destinationIds: [ID, ID] },
  regions: { title: 'Regions' },
  howItWorks: {
    title: 'How to book',
    'steps.0.title': 'Choose',
    'steps.0.body': '',
    'steps.1.title': 'Book',
    'steps.1.body': '',
  },
  guidesCta: { title: 'Our guides', body: '', points: ['Licensed', ''], ctaLabel: 'Meet them' },
  testimonials: { title: 'What trekkers say' },
  faq: { title: 'Questions', faqIds: [ID] },
};

describe('parseSectionForm', () => {
  it.each(homepageSectionTypes)('reads a valid %s section with its own schema', (type) => {
    const { result } = parseSectionForm(type, fd(valid[type]));
    expect(result).toMatchObject({ ok: true });
  });

  it('keeps picked ids once each, and drops empty points', () => {
    const p = parseSectionForm('popularDestinations', fd(valid.popularDestinations));
    expect(p.result).toMatchObject({ ok: true, data: { destinationIds: [ID] } });
    const g = parseSectionForm('guidesCta', fd(valid.guidesCta));
    expect(g.result).toMatchObject({ ok: true, data: { points: ['Licensed'] } });
  });

  it.each(['https://evil.example/x', 'javascript:alert(1)', '//evil.example'])(
    'refuses the popular search link %s: paths on this site only',
    (href) => {
      const { result } = parseSectionForm(
        'hero',
        fd({ ...valid.hero, 'popularSearches.0.href': href }),
      );
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.fieldErrors['popularSearches.0.href']).toBeDefined();
    },
  );

  it('refuses a hero without an image, and a how-it-works with one step', () => {
    const noImage = Object.fromEntries(
      Object.entries(valid.hero).filter(([k]) => k !== 'image.mediaId'),
    );
    expect(parseSectionForm('hero', fd(noImage)).result.ok).toBe(false);
    const oneStep = parseSectionForm('howItWorks', fd({ title: 'How', 'steps.0.title': 'Only' }));
    expect(oneStep.result).toMatchObject({ ok: false, fieldErrors: { steps: expect.any(String) } });
  });

  it('refuses a limit that is not a whole number from 1 to 12', () => {
    for (const limit of ['0', '13', '2.5', 'many']) {
      expect(parseSectionForm('nextDepartures', fd({ title: 'Next', limit })).result.ok).toBe(
        false,
      );
    }
  });
});
