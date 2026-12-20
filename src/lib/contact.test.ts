import { describe, expect, it } from 'vitest';
import { contactDefaults, contactSchema, toContactDetails } from './contact-env';
import { composeMessage, mailHref, telHref, whatsappHref } from './contact-links';

const parse = (raw: Record<string, string | undefined>) => contactSchema.safeParse(raw);

describe('contact settings', () => {
  it('uses the dummy values when nothing is set, and says so', () => {
    const c = toContactDetails(contactSchema.parse({}));
    expect(c.email).toBe('hello@example.com');
    expect(c.social).toHaveLength(6);
    expect(c.isSample).toBe(true);
  });

  it('hides what is set to empty', () => {
    const c = toContactDetails(
      contactSchema.parse({ NEXT_PUBLIC_X_URL: '', NEXT_PUBLIC_CONTACT_PHONE: '' }),
    );
    expect(c.phone).toBeUndefined();
    expect(c.social.map((s) => s.name)).not.toContain('x');
  });

  it('stops being sample only when every dummy value is gone', () => {
    const empty = Object.fromEntries(Object.keys(contactDefaults).map((k) => [k, '']));
    const real = { ...empty, NEXT_PUBLIC_CONTACT_EMAIL: 'team@trek.test' };
    expect(toContactDetails(contactSchema.parse(real)).isSample).toBe(false);
  });

  it('refuses links that are not web addresses, and phones without a country code', () => {
    expect(parse({ NEXT_PUBLIC_FACEBOOK_URL: 'javascript:alert(1)' }).success).toBe(false);
    expect(parse({ NEXT_PUBLIC_FACEBOOK_URL: 'facebook.com/us' }).success).toBe(false);
    expect(parse({ NEXT_PUBLIC_CONTACT_PHONE: '01 555' }).success).toBe(false);
    expect(parse({ NEXT_PUBLIC_CONTACT_EMAIL: 'not an email' }).success).toBe(false);
  });
});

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
