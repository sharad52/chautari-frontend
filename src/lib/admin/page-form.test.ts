import { describe, expect, it } from 'vitest';
import { NEW_PAGE_CARRY, parsePageForm, toPageFormValues } from './page-form';

const body = JSON.stringify({
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'We are a small team in Pokhara.' }] },
  ],
});
const form = (f: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(f)) fd.set(k, v);
  return fd;
};

describe('parsePageForm', () => {
  it('makes the address from the title and keeps the stored share image', () => {
    const { result } = parsePageForm(form({ title: 'About us', body }), {
      ogImageId: '55555555-5555-4555-8555-555555555555',
    });
    expect(result.ok && result.input).toMatchObject({
      slug: 'about-us',
      title: 'About us',
      seo: { ogImageId: '55555555-5555-4555-8555-555555555555' },
    });
  });

  it.each(['admin', 'packages', 'faqs', 'mock-media'])(
    'refuses the reserved address %s',
    (slug) => {
      const { result } = parsePageForm(form({ title: 'Something', slug, body }), NEW_PAGE_CARRY);
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.fieldErrors.slug).toMatch(/used by the site/);
    },
  );

  it('needs a body', () => {
    const { result } = parsePageForm(form({ title: 'Terms', body: '' }), NEW_PAGE_CARRY);
    expect(result.ok ? [] : Object.keys(result.fieldErrors)).toContain('body');
  });

  it('round-trips stored values to the form', () => {
    expect(
      toPageFormValues({
        slug: 'privacy',
        title: 'Privacy',
        summary: '',
        body,
        seo: { title: 'P' },
      }),
    ).toEqual({
      title: 'Privacy',
      slug: 'privacy',
      summary: '',
      body,
      seoTitle: 'P',
      seoDescription: '',
    });
  });
});
