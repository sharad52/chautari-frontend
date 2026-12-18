import { describe, expect, it } from 'vitest';
import { countGuideFilters, parseGuideFilters, toGuideQuery } from './guide-filters';

describe('parseGuideFilters', () => {
  it('keeps a valid destination slug and language code', () => {
    const f = parseGuideFilters({ destination: 'Langtang-Valley', language: 'DE' });
    expect(f).toEqual({ destination: 'langtang-valley', language: 'de' });
    expect(toGuideQuery(f)).toEqual({ destination: 'langtang-valley', language: 'de' });
    expect(countGuideFilters(f)).toBe(2);
  });

  it('drops bad values instead of failing', () => {
    const f = parseGuideFilters({ destination: '../etc', language: 'english' });
    expect(f).toEqual({ destination: null, language: null });
    expect(toGuideQuery(f)).toEqual({});
    expect(countGuideFilters(f)).toBe(0);
  });

  it('takes the first of repeated params and ignores empty ones', () => {
    expect(parseGuideFilters({ language: ['ja', 'fr'], destination: '' })).toEqual({
      destination: null,
      language: 'ja',
    });
  });
});
