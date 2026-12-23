import { describe, expect, it } from 'vitest';
import { parseMediaForm } from './media-form';

const form = (f: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(f)) fd.set(k, v);
  return fd;
};

describe('parseMediaForm', () => {
  it('treats an empty credit as none', () => {
    const { result } = parseMediaForm(form({ defaultAlt: 'Yaks at Gokyo' }), 3);
    expect(result).toEqual({
      ok: true,
      input: { version: 3, defaultAlt: 'Yaks at Gokyo', credit: null },
    });
  });

  it('needs an author and a licence once any credit is given, and https links', () => {
    const { result } = parseMediaForm(
      form({ defaultAlt: '', 'credit.sourceUrl': 'javascript:alert(1)' }),
      1,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors).sort()).toEqual([
      'credit.author',
      'credit.license',
      'credit.sourceUrl',
    ]);
  });

  it('keeps a full credit', () => {
    const { result } = parseMediaForm(
      form({
        defaultAlt: 'x',
        'credit.author': 'A. Rai',
        'credit.license': 'CC BY 4.0',
        'credit.licenseUrl': 'https://creativecommons.org/licenses/by/4.0/',
      }),
      2,
    );
    expect(result.ok && result.input.credit).toEqual({
      author: 'A. Rai',
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    });
  });
});
