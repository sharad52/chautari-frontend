import type { z } from 'zod';
import { getDictionary } from '@/i18n';

// Zod's own wording ("Too small: expected string…") is for developers.
const ZOD_DEFAULT = /^(Too small|Too big|Invalid|Expected)/;

/** A Zod issue in words a site owner understands. Our own refine messages are kept. */
export function fieldMessage(issue: z.core.$ZodIssue): string {
  const m = getDictionary('en').admin.form.messages;
  if (issue.code === 'custom' || !ZOD_DEFAULT.test(issue.message)) return issue.message;
  switch (issue.code) {
    case 'too_small': {
      const n = Number(issue.minimum);
      if (issue.origin === 'string') return m.tooShort(n);
      if (issue.origin === 'array' || issue.origin === 'set') return m.chooseAtLeast(n);
      return m.atLeast(n);
    }
    case 'too_big': {
      const n = Number(issue.maximum);
      if (issue.origin === 'string') return m.tooLong(n);
      if (issue.origin === 'array' || issue.origin === 'set') return m.chooseAtMost(n);
      return m.atMost(n);
    }
    case 'invalid_type':
      // Nothing was entered: say it is needed, not that the type is wrong.
      if (/received undefined$/.test(issue.message)) return m.required;
      return issue.expected === 'number' ? m.wholeNumber : m.required;
    case 'not_multiple_of':
      return m.step(Number(issue.divisor));
    case 'invalid_value':
      return m.chooseOne;
    case 'invalid_format':
      return issue.format === 'uuid' ? m.chooseOne : m.check;
    default:
      return m.check;
  }
}

/** Field name → message, first problem per field. Names are Zod paths joined with dots. */
export function fieldErrorsOf(issues: readonly z.core.$ZodIssue[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join('.') || 'form';
    out[key] ??= fieldMessage(issue);
  }
  return out;
}
