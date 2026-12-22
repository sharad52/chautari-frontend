import { describe, expect, it } from 'vitest';
import { slugify } from './slug';

describe('slugify', () => {
  it('makes a web address from a name', () => {
    expect(slugify('Everest Base Camp')).toBe('everest-base-camp');
    expect(slugify('  Gokyo Lakes & Renjo La! ')).toBe('gokyo-lakes-renjo-la');
    expect(slugify('Ghorepani–Poon Hill')).toBe('ghorepani-poon-hill');
  });
  it('drops accents and letters outside a–z', () => {
    expect(slugify('Ama Dablam Café')).toBe('ama-dablam-cafe');
    expect(slugify('लाङटाङ Langtang')).toBe('langtang');
  });
  it('stays within 80 characters without a hyphen at the end', () => {
    const s = slugify(`${'word '.repeat(30)}`);
    expect(s.length).toBeLessThanOrEqual(80);
    expect(s.endsWith('-')).toBe(false);
  });
});
