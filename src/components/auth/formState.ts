import type { AuthField, FormState } from '@/lib/auth-forms';

/** The Astryx status for a field the server marked as wrong. */
export function fieldStatus(
  state: FormState,
  field: AuthField,
  message: string,
): { type: 'error'; message: string } | undefined {
  return state.status === 'error' && state.fields?.includes(field)
    ? { type: 'error', message }
    : undefined;
}
