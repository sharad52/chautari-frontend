'use client';

import { useActionState } from 'react';
import { saveSection } from '@/app/admin/(panel)/homepage/actions';
import { CountedInput } from '@/components/admin/CountedInput';
import { ErrorSummary } from '@/components/admin/ErrorSummary';
import { ImagePicker, type MediaOption } from '@/components/admin/ImagePicker';
import { ListField } from '@/components/admin/ListField';
import { RowsField } from '@/components/admin/RowsField';
import { CheckboxGroup, SelectField, TextField } from '@/components/admin/content/fields';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { fieldId } from '@/lib/admin/field-ids';
import {
  IDS_OF,
  ROW_LIMITS,
  ROWS_OF,
  type SectionFormState,
  type SectionFormValues,
} from '@/lib/admin/homepage-form';
import type { HomepageSectionType } from '@/lib/schemas';
import type { PickOption } from '@/server/admin/homepage';

export type SectionFormProps = {
  type: HomepageSectionType;
  version: number;
  initial: SectionFormValues;
  options: PickOption[];
  media: MediaOption[];
};

const has: Record<'eyebrow' | 'lead' | 'body', readonly HomepageSectionType[]> = {
  eyebrow: ['hero'],
  lead: ['hero', 'nextDepartures', 'popularDestinations', 'regions'],
  body: ['guidesCta'],
};

/** The fields of one fixed section type, and nothing else: this is not a page builder. */
export function SectionForm({ type, version, initial, options, media }: SectionFormProps) {
  const l = getDictionary('en').admin.homepage;
  const formCopy = getDictionary('en').admin.form;
  const f = l.fields;
  const [state, action, pending] = useActionState<SectionFormState, FormData>(saveSection, {
    status: 'idle',
  });
  const values = state.status === 'invalid' ? state.values : initial;
  const errors = state.status === 'invalid' ? state.fieldErrors : {};
  const err = (p: string) => errors[p];
  const rowsName = ROWS_OF[type];
  const idsName = IDS_OF[type];

  const labels: Record<string, string> = {
    eyebrow: f.eyebrow,
    title: f.title,
    lead: f.lead,
    body: f.body,
    'image.alt': f.image,
    image: f.image,
    searchPlaceholder: f.searchPlaceholder,
    limit: f.limit,
    ctaLabel: f.ctaLabel,
    points: f.points,
    popularSearches: f.popularSearches,
    items: f.items,
    steps: f.steps,
    destinationIds: f.destinationIds,
    testimonialIds: f.testimonialIds,
    faqIds: f.faqIds,
  };
  const rowLabel = { popularSearches: f.search, items: f.item, steps: f.step };
  const labelFor = (path: string) => {
    if (labels[path]) return labels[path];
    const m = /^(popularSearches|items|steps)\.(\d+)\./.exec(path);
    return m?.[1] && m[2] ? rowLabel[m[1] as keyof typeof rowLabel](Number(m[2]) + 1) : undefined;
  };
  const errorCount = Object.keys(errors).length;

  return (
    <form
      key={state.status === 'invalid' ? `invalid-${state.at}` : `v-${version}`}
      action={action}
      noValidate
      className="flex max-w-3xl flex-col gap-6"
    >
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="version" value={version} />
      {errorCount > 0 ? (
        <ErrorSummary
          title={formCopy.summaryTitle(errorCount)}
          errors={errors}
          labels={labelFor}
          focusKey={state}
        />
      ) : null}

      {has.eyebrow.includes(type) ? (
        <TextField
          path="eyebrow"
          label={f.eyebrow}
          defaultValue={values.eyebrow}
          maxLength={40}
          isOptional
          error={err('eyebrow')}
        />
      ) : null}
      <TextField
        path="title"
        label={f.title}
        defaultValue={values.title}
        maxLength={80}
        error={err('title')}
      />
      {has.lead.includes(type) ? (
        <CountedInput
          id={fieldId('lead')}
          name="lead"
          label={f.lead}
          defaultValue={values.lead}
          maxLength={200}
          isMultiline
          isOptional
          error={err('lead')}
        />
      ) : null}
      {has.body.includes(type) ? (
        <CountedInput
          id={fieldId('body')}
          name="body"
          label={f.body}
          defaultValue={values.body}
          maxLength={300}
          isMultiline
          isOptional
          error={err('body')}
        />
      ) : null}

      {type === 'hero' ? (
        <>
          <ImagePicker
            name="image"
            label={f.image}
            value={values.image}
            options={media}
            altError={err('image.alt') ?? err('image')}
          />
          <TextField
            path="searchPlaceholder"
            label={f.searchPlaceholder}
            defaultValue={values.searchPlaceholder}
            maxLength={60}
            isOptional
            error={err('searchPlaceholder')}
          />
        </>
      ) : null}

      {type === 'nextDepartures' ? (
        <SelectField
          path="limit"
          label={f.limit}
          defaultValue={values.limit}
          options={Array.from({ length: 12 }, (_, i) => ({
            value: String(i + 1),
            label: String(i + 1),
          }))}
          error={err('limit')}
        />
      ) : null}

      {rowsName === 'popularSearches' ? (
        <RowsField
          prefix="popularSearches"
          label={f.popularSearches}
          hint={f.popularSearchesHint}
          error={err('popularSearches')}
          columns={[
            { key: 'label', label: f.searchLabel, maxLength: 30 },
            { key: 'href', label: f.searchHref, maxLength: 500 },
          ]}
          defaultRows={values.rows}
          max={ROW_LIMITS.popularSearches}
          addLabel={f.addSearch}
          rowLabel={f.search}
          removeLabel={f.removeSearch}
          errorFor={err}
        />
      ) : rowsName ? (
        <RowsField
          prefix={rowsName}
          label={rowsName === 'items' ? f.items : f.steps}
          error={err(rowsName)}
          columns={[
            { key: 'title', label: f.rowTitle, maxLength: 60 },
            { key: 'body', label: f.rowBody, maxLength: 300 },
          ]}
          defaultRows={values.rows}
          max={ROW_LIMITS[rowsName]}
          addLabel={rowsName === 'items' ? f.addItem : f.addStep}
          rowLabel={rowsName === 'items' ? f.item : f.step}
          removeLabel={rowsName === 'items' ? f.removeItem : f.removeStep}
          errorFor={err}
        />
      ) : null}

      {type === 'guidesCta' ? (
        <>
          <ListField
            id={fieldId('points')}
            name="points"
            label={f.points}
            error={err('points')}
            defaultValue={values.points}
            max={5}
            maxLength={60}
            addLabel={f.addPoint}
            itemLabel={f.point}
            removeLabel={f.removePoint}
          />
          <TextField
            path="ctaLabel"
            label={f.ctaLabel}
            defaultValue={values.ctaLabel}
            maxLength={30}
            error={err('ctaLabel')}
          />
        </>
      ) : null}

      {idsName ? (
        options.length > 0 ? (
          <CheckboxGroup
            path={idsName}
            label={f[idsName]}
            hint={f[`${idsName}Hint`]}
            options={options}
            defaultValue={values.ids}
            error={err(idsName)}
            isOptional
          />
        ) : (
          <p className="text-stone-700">{f.noneToPick}</p>
        )
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" label={l.save} isLoading={pending} />
        <p role="status" className="font-semibold text-pipal-700">
          {state.status === 'saved' ? l.saved : ''}
        </p>
        {state.status === 'error' ? (
          <p role="alert" className="font-semibold text-brick-700">
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
