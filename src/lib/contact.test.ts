import { describe, expect, it } from 'vitest';
import { composeMessage, mailHref, telHref, whatsappHref } from './contact-links';

describe('contact links', () => {
  it('builds phone and WhatsApp links from a written number', () => {
    expect(telHref('+977 (000) 000-0000')).toBe('tel:+9770000000000');
    expect(whatsappHref('+977 000 000 0000')).toBe('https://wa.me/9770000000000');
  });

  it('escapes the message so it cannot add fields to the email', () => {
    const href = mailHref('a@example.com', { subject: 'Hi', body: 'A & B\n&cc=x@example.com' });
    expect(href).toBe(
      'mailto:a@example.com?subject=Hi&body=A%20%26%20B%0D%0A%26cc%3Dx%40example.com',
    );
  });

  it('leaves out facts that were not filled in', () => {
    const facts = [
      { label: 'Name', value: ' Asha ' },
      { label: 'Trek', value: '' },
    ];
    expect(composeMessage(facts, 'Hello ')).toBe('Name: Asha\n\nHello');
    expect(composeMessage([], '')).toBe('');
  });
});
