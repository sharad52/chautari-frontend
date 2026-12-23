import { describe, expect, it } from 'vitest';
import { NEW_FAQ_CARRY, parseFaqForm, scopeKey, parseScopeKey, toFaqFormValues } from './faq-form';

const D = '66666666-6666-4666-8666-666666666666';
const answer = 'Yes, and we arrange it for you once you book.';
const form = (f: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(f)) fd.set(k, v);
  return fd;
};

describe('parseFaqForm', () => {
  it('builds the scope from the chosen place, and puts a new FAQ last', () => {
    const { result } = parseFaqForm(
      form({
        question: 'Do I need a permit?',
        answer,
        category: 'trekking',
        scope: 'destination',
        destinationId: D,
        packageId: 'ignored',
      }),
      NEW_FAQ_CARRY,
    );
    expect(result.ok && result.input).toEqual({
      question: 'Do I need a permit?',
      answer,
      category: 'trekking',
      scope: { type: 'destination', destinationId: D },
      position: 999,
    });
  });

  it('keeps the stored position on edit', () => {
    const { result } = parseFaqForm(
      form({ question: 'Do I need a permit?', answer, category: 'other', scope: 'general' }),
      { position: 4 },
    );
    expect(result.ok && result.input).toMatchObject({ scope: { type: 'general' }, position: 4 });
  });

  it('asks for the destination when that place is chosen without one', () => {
    const { result } = parseFaqForm(
      form({ question: 'Do I need a permit?', answer, category: 'other', scope: 'destination' }),
      NEW_FAQ_CARRY,
    );
    expect(result.ok ? [] : Object.keys(result.fieldErrors)).toEqual(['destinationId']);
  });

  it('round-trips stored values', () => {
    expect(
      toFaqFormValues({
        question: 'Q?',
        answer,
        category: 'booking',
        scope: { type: 'package', packageId: D },
      }),
    ).toEqual({
      question: 'Q?',
      answer,
      category: 'booking',
      scope: 'package',
      destinationId: '',
      packageId: D,
    });
  });
});

describe('scope keys', () => {
  it('names one place in a URL and reads it back, dropping anything else', () => {
    expect(scopeKey({ type: 'destination', destinationId: D })).toBe(`destination:${D}`);
    expect(parseScopeKey(`package:${D}`)).toEqual({ type: 'package', packageId: D });
    expect(parseScopeKey('general')).toEqual({ type: 'general' });
    expect(parseScopeKey('package:not-an-id')).toEqual({ type: 'general' });
    expect(parseScopeKey(undefined)).toEqual({ type: 'general' });
  });
});
