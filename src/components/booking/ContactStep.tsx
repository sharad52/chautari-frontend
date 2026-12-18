import { controlStyles, labelStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import type { BookingContact } from '@/types/domain';

export type ContactValues = Required<BookingContact>;
export type ContactField = keyof ContactValues;

export type ContactStepProps = {
  values: ContactValues;
  onChange: (field: ContactField, value: string) => void;
  errors: Partial<Record<ContactField, string>>;
  summaryRef: React.Ref<HTMLDivElement>;
};

const fields: Array<{
  name: ContactField;
  type: string;
  autoComplete: string;
  required: boolean;
}> = [
  { name: 'name', type: 'text', autoComplete: 'name', required: true },
  { name: 'email', type: 'email', autoComplete: 'email', required: true },
  { name: 'phone', type: 'tel', autoComplete: 'tel', required: true },
  { name: 'nationality', type: 'text', autoComplete: 'country-name', required: true },
];

/** Contact details only: no passport or payment fields. Errors sit next to each field. */
export function ContactStep({ values, onChange, errors, summaryRef }: ContactStepProps) {
  const t = getDictionary('en');
  const c = t.booking.contact;
  const errorList = (Object.keys(errors) as ContactField[]).filter((k) => errors[k]);

  const hintFor = (name: ContactField) =>
    name === 'email' ? c.emailHint : name === 'note' ? c.noteHint : null;

  const describedBy = (name: ContactField) =>
    [hintFor(name) ? `c-${name}-hint` : null, errors[name] ? `c-${name}-error` : null]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <div>
      <div ref={summaryRef} tabIndex={-1} aria-live="polite">
        {errorList.length > 0 ? (
          <div className="mb-6 rounded-card border border-brick-600 bg-brick-100 p-4 text-brick-700">
            <p className="font-semibold">{c.errorSummary}</p>
            <ul className="mt-2 list-disc pl-5">
              {errorList.map((k) => (
                <li key={k}>
                  <a href={`#c-${k}`} className="underline underline-offset-4">
                    {errors[k]}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.name} className="flex flex-col gap-1.5">
            <label htmlFor={`c-${f.name}`} className={labelStyles}>
              {c[f.name]} <span className="font-normal text-stone-700">{c.required}</span>
            </label>
            <input
              id={`c-${f.name}`}
              name={f.name}
              type={f.type}
              autoComplete={f.autoComplete}
              required={f.required}
              value={values[f.name]}
              onChange={(e) => onChange(f.name, e.target.value)}
              aria-invalid={errors[f.name] ? true : undefined}
              aria-describedby={describedBy(f.name)}
              className={controlStyles}
            />
            {hintFor(f.name) ? (
              <p id={`c-${f.name}-hint`} className="text-sm text-stone-700">
                {hintFor(f.name)}
              </p>
            ) : null}
            {errors[f.name] ? (
              <p id={`c-${f.name}-error`} className="text-sm font-semibold text-brick-700">
                {errors[f.name]}
              </p>
            ) : null}
          </div>
        ))}

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="c-note" className={labelStyles}>
            {c.note} <span className="font-normal text-stone-700">{c.optional}</span>
          </label>
          <textarea
            id="c-note"
            name="note"
            rows={3}
            maxLength={1000}
            value={values.note}
            onChange={(e) => onChange('note', e.target.value)}
            aria-invalid={errors.note ? true : undefined}
            aria-describedby={describedBy('note')}
            className={controlStyles}
          />
          <p id="c-note-hint" className="text-sm text-stone-700">
            {c.noteHint}
          </p>
          {errors.note ? (
            <p id="c-note-error" className="text-sm font-semibold text-brick-700">
              {errors.note}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
