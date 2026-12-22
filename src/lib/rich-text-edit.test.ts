import { describe, expect, it } from 'vitest';
import { applyFormat } from './rich-text-edit';

describe('applyFormat', () => {
  it('wraps the selection in bold or italic marks and keeps it selected', () => {
    expect(applyFormat('a word here', 2, 6, 'bold')).toEqual({
      value: 'a **word** here',
      start: 4,
      end: 8,
    });
    expect(applyFormat('a word', 2, 6, 'italic')).toEqual({ value: 'a *word*', start: 3, end: 7 });
  });

  it('inserts sample text when nothing is selected', () => {
    const r = applyFormat('x ', 2, 2, 'bold');
    expect(r.value).toBe('x **bold text**');
    expect(r.value.slice(r.start, r.end)).toBe('bold text');
  });

  it('turns the selected lines into a heading or a list', () => {
    expect(applyFormat('one\ntwo', 0, 7, 'bullets').value).toBe('- one\n- two');
    expect(applyFormat('one\ntwo', 0, 7, 'numbers').value).toBe('1. one\n2. two');
    expect(applyFormat('intro\ntitle', 7, 7, 'heading').value).toBe('intro\n## title');
  });

  it('does not add a second heading mark', () => {
    expect(applyFormat('## title', 3, 3, 'heading').value).toBe('## title');
  });

  it('makes a link with the address selected for typing', () => {
    const r = applyFormat('see site', 4, 8, 'link');
    expect(r.value).toBe('see [site](https://)');
    expect(r.value.slice(r.start, r.end)).toBe('https://');
  });
});
