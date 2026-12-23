'use client';

import { useState } from 'react';
import { changeFaqStatus, deleteFaq, saveFaq } from '@/app/admin/(panel)/faqs/actions';
import { AdminField, fieldA11y } from '@/components/admin/AdminField';
import { ContentForm } from '@/components/admin/content/ContentForm';
import { SelectField } from '@/components/admin/content/fields';
import type { PublishPanelProps } from '@/components/admin/content/PublishPanel';
import { CountedInput } from '@/components/admin/CountedInput';
import { FormSection } from '@/components/admin/FormSection';
import { RichTextField } from '@/components/admin/RichTextField';
import { controlStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import type { FaqFormValues } from '@/lib/admin/faq-form';
import { fieldId } from '@/lib/admin/field-ids';
import { faqCategorySchema } from '@/lib/schemas';

const FIELD_ORDER = [
  'question',
  'answer',
  'category',
  'scope',
  'destinationId',
  'packageId',
] as const;

type Place = { id: string; name: string };

export type FaqFormProps = {
  id: string | null;
  version: number | null;
  initial: FaqFormValues;
  destinations: Place[];
  packages: Place[];
  publish?: Pick<PublishPanelProps, 'id' | 'version' | 'status' | 'updatedAt' | 'isDeletable'>;
};

/** Create or edit an FAQ and choose where it shows. */
export function FaqForm({ id, version, initial, destinations, packages, publish }: FaqFormProps) {
  const l = getDictionary('en').admin.faqs;
  const f = l.fields;
  const labels: Record<string, string> = {
    question: f.question,
    answer: f.answer,
    category: f.category,
    scope: f.scope,
    destinationId: f.destinationId,
    packageId: f.packageId,
  };

  return (
    <ContentForm
      formId="faq-form"
      id={id}
      version={version}
      initial={initial}
      action={saveFaq}
      copy={l}
      fieldOrder={FIELD_ORDER}
      labelFor={(path) => labels[path]}
      publish={
        publish ? { ...publish, statusAction: changeFaqStatus, deleteAction: deleteFaq } : undefined
      }
    >
      {({ values, err, markEdited }) => (
        <>
          <FormSection
            title={l.sections.question.title}
            description={l.sections.question.description}
          >
            <CountedInput
              id={fieldId('question')}
              name="question"
              label={f.question}
              error={err('question')}
              defaultValue={values.question}
              maxLength={200}
              onEdit={markEdited}
            />
            <RichTextField
              id={fieldId('answer')}
              name="answer"
              label={f.answer}
              defaultValue={values.answer}
              maxLength={3000}
              error={err('answer')}
              onChange={markEdited}
            />
            <SelectField
              path="category"
              label={f.category}
              defaultValue={values.category}
              options={faqCategorySchema.options.map((c) => ({ value: c, label: l.categories[c] }))}
              error={err('category')}
            />
          </FormSection>

          <FormSection title={l.sections.place.title} description={l.sections.place.description}>
            <PlaceFields
              values={values}
              destinations={destinations}
              packages={packages}
              err={err}
            />
          </FormSection>
        </>
      )}
    </ContentForm>
  );
}

/** The place, then the destination or package it names. The other choice is not posted. */
function PlaceFields({
  values,
  destinations,
  packages,
  err,
}: {
  values: FaqFormValues;
  destinations: Place[];
  packages: Place[];
  err: (path: string) => string | undefined;
}) {
  const l = getDictionary('en').admin.faqs;
  const f = l.fields;
  const [scope, setScope] = useState(values.scope);
  const scopeError = err('scope');
  const target =
    scope === 'destination'
      ? {
          path: 'destinationId',
          label: f.destinationId,
          items: destinations,
          value: values.destinationId,
        }
      : scope === 'package'
        ? { path: 'packageId', label: f.packageId, items: packages, value: values.packageId }
        : null;
  const targetError = target ? err(target.path) : undefined;
  return (
    <>
      <AdminField id={fieldId('scope')} label={f.scope} error={scopeError}>
        <select
          name="scope"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          {...fieldA11y(fieldId('scope'), { error: scopeError })}
          className={controlStyles}
        >
          {(['general', 'destination', 'package'] as const).map((s) => (
            <option key={s} value={s}>
              {l.scopes[s]}
            </option>
          ))}
        </select>
      </AdminField>
      {target ? (
        <AdminField
          key={target.path}
          id={fieldId(target.path)}
          label={target.label}
          error={targetError}
        >
          <select
            name={target.path}
            defaultValue={target.value}
            {...fieldA11y(fieldId(target.path), { error: targetError })}
            className={controlStyles}
          >
            <option value="">{f.choose}</option>
            {target.items.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </AdminField>
      ) : null}
    </>
  );
}
