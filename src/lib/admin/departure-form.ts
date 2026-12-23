import { z } from 'zod';
import { getDictionary } from '@/i18n';
import { dateOnlySchema, departureInputSchema, type DepartureInput } from '@/lib/schemas';
import { fieldErrorsOf } from './field-messages';
import { formReader, whole } from './form-read';

export type DepartureValues = { startDate: string; seatsTotal: string; status: string };

/** What one date's form shows after a save, a refusal or an error. `at` tells repeats apart. */
export type DepartureState =
  | { status: 'idle' }
  | { status: 'saved'; message: string; at: number }
  | { status: 'invalid'; values: DepartureValues; fieldErrors: Record<string, string>; at: number }
  | { status: 'error'; message: string; at: number }
  | { status: 'reauth'; at: number };

export type DepartureAction = (prev: DepartureState, form: FormData) => Promise<DepartureState>;

/** Owners open or close a date here; cancelling has its own action, with re-auth. */
const editableStatus = z.enum(['open', 'closed']);

export function parseDepartureForm(fd: FormData): {
  values: DepartureValues;
  result: { ok: true; input: DepartureInput } | { ok: false; fieldErrors: Record<string, string> };
} {
  const { str } = formReader(fd);
  const values = {
    startDate: str('startDate'),
    seatsTotal: str('seatsTotal'),
    status: str('status') || 'open',
  };
  const parsed = departureInputSchema
    .extend({ startDate: dateOnlySchema, status: editableStatus })
    .safeParse({
      startDate: values.startDate,
      seatsTotal: whole(values.seatsTotal),
      status: values.status,
    });
  if (parsed.success) return { values, result: { ok: true, input: parsed.data } };
  const fieldErrors = fieldErrorsOf(parsed.error.issues);
  if (fieldErrors.startDate)
    fieldErrors.startDate = getDictionary('en').admin.packages.dates.errors.date;
  return { values, result: { ok: false, fieldErrors } };
}
