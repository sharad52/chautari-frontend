// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MessageForm } from './MessageForm';

const props = {
  email: 'hello@example.com',
  whatsapp: '+977 000 000 0000',
  treks: ['Langtang Valley'],
};
const param = (el: HTMLElement, name: string) =>
  new URL(el.getAttribute('href') ?? '').searchParams.get(name) ?? '';

describe('MessageForm', () => {
  it('puts what was typed into the email and the WhatsApp message', async () => {
    const user = userEvent.setup();
    render(<MessageForm {...props} />);
    await user.selectOptions(screen.getByLabelText('Trek'), 'Langtang Valley');
    await user.selectOptions(screen.getByLabelText('What is it about?'), 'guide');
    await user.type(screen.getByLabelText('Your name'), 'Asha');
    await user.type(screen.getByLabelText('Your message'), 'Is May & June fine?');

    const email = screen.getByRole('link', { name: /email/i });
    expect(email.getAttribute('href')).toMatch(/^mailto:hello@example\.com\?/);
    const chat = screen.getByRole('link', { name: /whatsapp/i });
    expect(chat.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/9770000000000\?/);
    for (const text of [param(email, 'body'), param(chat, 'text')]) {
      expect(text).toContain('About: A guide');
      expect(text).toContain('Trek: Langtang Valley');
      expect(text).toContain('Name: Asha');
      expect(text).toContain('Is May & June fine?');
    }
  });

  it('offers only the ways that are set up', () => {
    render(<MessageForm {...props} whatsapp={undefined} />);
    expect(screen.getByRole('link', { name: /email/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /whatsapp/i })).not.toBeInTheDocument();
  });
});
