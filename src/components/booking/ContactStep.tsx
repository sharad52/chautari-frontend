import { Banner } from '@astryxdesign/core/Banner';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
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

const fields = [
  { name: 'name', type: 'text', autoComplete: 'name' },
  { name: 'email', type: 'email', autoComplete: 'email' },
  { name: 'phone', type: 'tel', autoComplete: 'tel' },
  // Browsers can only fill in a country ("United Kingdom"), not a nationality ("British").
  { name: 'nationality', type: 'text', autoComplete: 'off' },
] as const;

const errorStatus = (message?: string) =>
  message ? ({ type: 'error', message } as const) : undefined;

/** Contact details only: no passport or payment fields. Errors sit next to each field. */
export function ContactStep({ values, onChange, errors, summaryRef }: ContactStepProps) {
  const t = getDictionary('en');
  const c = t.booking.contact;
  const errorList = (Object.keys(errors) as ContactField[]).filter((k) => errors[k]);

  return (
    <div>
      <div ref={summaryRef} tabIndex={-1} aria-live="polite">
        {errorList.length > 0 ? (
          <Banner status="error" title={c.errorSummary} collapsible={false} className="mb-6">
            <ul className="list-disc pl-5">
              {errorList.map((k) => (
                <li key={k}>
                  <a href={`#c-${k}`} className="text-brick-700 underline underline-offset-4">
                    {errors[k]}
                  </a>
                </li>
              ))}
            </ul>
          </Banner>
        ) : null}
      </div>

      <div className="grid items-start gap-5 sm:grid-cols-2">
        {fields.map((f) => (
          <TextInput
            key={f.name}
            id={`c-${f.name}`}
            htmlName={f.name}
            type={f.type}
            autoComplete={f.autoComplete}
            label={c[f.name]}
            isRequired
            description={f.name === 'email' ? c.emailHint : undefined}
            value={values[f.name]}
            onChange={(v) => onChange(f.name, v)}
            status={errorStatus(errors[f.name])}
            width="100%"
          />
        ))}
        <TextArea
          id="c-note"
          htmlName="note"
          label={c.note}
          isOptional
          description={c.noteHint}
          rows={3}
          maxLength={1000}
          value={values.note}
          onChange={(v) => onChange('note', v)}
          status={errorStatus(errors.note)}
          width="100%"
          containerClassName="sm:col-span-2"
        />
      </div>
      <p className="mt-4 text-sm text-stone-700">{c.kept}</p>
    </div>
  );
}
