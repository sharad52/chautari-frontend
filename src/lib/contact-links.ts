/** Links that open the visitor's own phone, email or WhatsApp app. */

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function mailHref(email: string, message?: { subject: string; body: string }): string {
  if (!message) return `mailto:${email}`;
  // Line breaks in a mailto body must be CRLF (RFC 6068).
  const body = message.body.replace(/\r?\n/g, '\r\n');
  return `mailto:${email}?subject=${encodeURIComponent(message.subject)}&body=${encodeURIComponent(body)}`;
}

export function whatsappHref(phone: string, text?: string): string {
  const base = `https://wa.me/${phone.replace(/\D/g, '')}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/** "Label: value" lines for the facts that were filled in, then the message itself. */
export function composeMessage(
  facts: Array<{ label: string; value: string }>,
  message: string,
): string {
  const lines = facts
    .filter((f) => f.value.trim() !== '')
    .map((f) => `${f.label}: ${f.value.trim()}`);
  return [lines.join('\n'), message.trim()].filter((part) => part !== '').join('\n\n');
}
