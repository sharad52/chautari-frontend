import { describe, expect, it } from 'vitest';
import { parseRichText, richTextToPlain } from './rich-text';

describe('parseRichText', () => {
  it('reads headings, paragraphs and lists', () => {
    expect(parseRichText('## Title\n### Sub\nOne line\nsame paragraph\n\nNext')).toEqual([
      { type: 'h2', inline: [{ type: 'text', text: 'Title' }] },
      { type: 'h3', inline: [{ type: 'text', text: 'Sub' }] },
      { type: 'p', inline: [{ type: 'text', text: 'One line same paragraph' }] },
      { type: 'p', inline: [{ type: 'text', text: 'Next' }] },
    ]);
    expect(parseRichText('- a\n- b\n\n1. c\n2. d')).toEqual([
      { type: 'ul', items: [[{ type: 'text', text: 'a' }], [{ type: 'text', text: 'b' }]] },
      { type: 'ol', items: [[{ type: 'text', text: 'c' }], [{ type: 'text', text: 'd' }]] },
    ]);
  });

  it('reads bold, italic and safe links', () => {
    expect(parseRichText('**a** and *b* see [site](https://x.test) or [here](/faqs)')).toEqual([
      {
        type: 'p',
        inline: [
          { type: 'strong', children: [{ type: 'text', text: 'a' }] },
          { type: 'text', text: ' and ' },
          { type: 'em', children: [{ type: 'text', text: 'b' }] },
          { type: 'text', text: ' see ' },
          { type: 'link', href: 'https://x.test', children: [{ type: 'text', text: 'site' }] },
          { type: 'text', text: ' or ' },
          { type: 'link', href: '/faqs', children: [{ type: 'text', text: 'here' }] },
        ],
      },
    ]);
  });

  it('never makes a link from an unsafe address', () => {
    for (const href of [
      'javascript:alert(1)',
      'data:text/html,x',
      '//evil.test',
      'http://x.test',
    ]) {
      const blocks = parseRichText(`[a](${href})`);
      expect(JSON.stringify(blocks)).not.toContain('"link"');
      expect(richTextToPlain(`[a](${href})`)).toBe('a');
    }
  });

  it('keeps HTML and unclosed marks as literal text', () => {
    expect(parseRichText('<b>hi</b> **open')).toEqual([
      { type: 'p', inline: [{ type: 'text', text: '<b>hi</b> **open' }] },
    ]);
  });

  it('gives an empty list for empty text', () => {
    expect(parseRichText('  \n\n ')).toEqual([]);
  });
});
