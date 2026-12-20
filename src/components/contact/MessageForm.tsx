'use client';

import { useState } from 'react';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Field } from '@/components/ui/Field';
import { controlStyles } from '@/components/ui/formStyles';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { composeMessage, mailHref, whatsappHref } from '@/lib/contact-links';

export type MessageFormProps = {
  email?: string;
  whatsapp?: string;
  /** Names of the treks to choose from. */
  treks: string[];
  className?: string;
};

const topics = ['route', 'guide', 'price', 'booking', 'other'] as const;
type Topic = (typeof topics)[number];

/**
 * Writes the message for the visitor's own email app or WhatsApp. There is no
 * server behind it, so nothing is sent or stored here, and the page says so.
 */
export function MessageForm({ email, whatsapp, treks, className }: MessageFormProps) {
  const l = getDictionary('en').contact.form;
  const [topic, setTopic] = useState<Topic>('route');
  const [trek, setTrek] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');

  const text = composeMessage(
    [
      { label: l.lines.topic, value: l.topics[topic] },
      { label: l.lines.trek, value: trek },
      { label: l.lines.name, value: name },
    ],
    message,
  );

  return (
    <form className={cn('grid gap-5', className)} onSubmit={(e) => e.preventDefault()}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field htmlFor="m-topic" label={l.topic}>
          <select
            id="m-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value as Topic)}
            className={controlStyles}
          >
            {topics.map((k) => (
              <option key={k} value={k}>
                {l.topics[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field htmlFor="m-trek" label={l.trek}>
          <select
            id="m-trek"
            value={trek}
            onChange={(e) => setTrek(e.target.value)}
            className={controlStyles}
          >
            <option value="">{l.anyTrek}</option>
            {treks.map((trekName) => (
              <option key={trekName} value={trekName}>
                {trekName}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field htmlFor="m-name" label={l.name}>
        <input
          id="m-name"
          type="text"
          autoComplete="name"
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={controlStyles}
        />
      </Field>
      <Field htmlFor="m-message" label={l.message} hint={l.messageHint}>
        <textarea
          id="m-message"
          rows={5}
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-describedby="m-message-hint"
          className={controlStyles}
        />
      </Field>
      <div>
        <div className="grid gap-3 sm:flex sm:flex-wrap">
          {email ? (
            <ButtonLink
              href={mailHref(email, { subject: l.subject(l.topics[topic]), body: text })}
              variant="secondary"
              size="lg"
              label={l.byEmail}
              icon={<Icon name="mail" />}
            />
          ) : null}
          {whatsapp ? (
            <ButtonLink
              href={whatsappHref(whatsapp, text)}
              target="_blank"
              rel="noopener noreferrer"
              variant="secondary"
              size="lg"
              label={l.byWhatsapp}
              icon={<Icon name="whatsapp" />}
            />
          ) : null}
        </div>
        <p className="mt-3 text-sm text-stone-700">{l.note}</p>
      </div>
    </form>
  );
}
