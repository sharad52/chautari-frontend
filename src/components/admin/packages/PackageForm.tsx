'use client';

import { useState } from 'react';
import {
  changePackageStatus,
  deletePackage,
  savePackage,
} from '@/app/admin/(panel)/packages/actions';
import { ContentForm } from '@/components/admin/content/ContentForm';
import {
  CheckboxGroup,
  NameSlugFields,
  SelectField,
  SeoFields,
  TextField,
  useMediaOptions,
} from '@/components/admin/content/fields';
import type { PublishPanelProps } from '@/components/admin/content/PublishPanel';
import { FormSection } from '@/components/admin/FormSection';
import { ImagePicker, type MediaOption } from '@/components/admin/ImagePicker';
import { ListField } from '@/components/admin/ListField';
import { RichTextField } from '@/components/admin/RichTextField';
import { AdminField, fieldA11y } from '@/components/admin/AdminField';
import { controlStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import { fieldId } from '@/lib/admin/field-ids';
import type { PackageFormValues } from '@/lib/admin/package-form';
import { currencySchema } from '@/lib/schemas';

const FIELD_ORDER = [
  'title',
  'slug',
  'destinationId',
  'routeId',
  'durationDays',
  'pricePerPerson.amount',
  'pricePerPerson.currency',
  'groupSize.min',
  'groupSize.max',
  'included',
  'notIncluded',
  'cancellationPolicy',
  'guideIds',
  'coverImage',
  'seo.title',
  'seo.description',
] as const;

type Choice = { id: string; name: string; status: string };

export type PackageFormProps = {
  id: string | null;
  version: number | null;
  isPublished: boolean;
  initial: PackageFormValues;
  destinations: Choice[];
  routes: Array<Choice & { destinationId: string; days: number }>;
  guides: Choice[];
  media: MediaOption[];
  publish?: Pick<PublishPanelProps, 'id' | 'version' | 'status' | 'updatedAt' | 'isDeletable'>;
};

/** Create or edit a package. Its dates are a separate section with their own saves. */
export function PackageForm({
  id,
  version,
  isPublished,
  initial,
  destinations,
  routes,
  guides,
  media: initialMedia,
  publish,
}: PackageFormProps) {
  const t = getDictionary('en');
  const l = t.admin.packages;
  const f = l.fields;
  const { media, upload, addMedia } = useMediaOptions(initialMedia);
  const named = (c: Choice) => (c.status === 'draft' ? t.admin.draftOption(c.name) : c.name);

  const labels: Record<string, string> = {
    title: f.title,
    slug: f.slug,
    destinationId: f.destinationId,
    routeId: f.routeId,
    durationDays: f.durationDays,
    'pricePerPerson.amount': f.price,
    'pricePerPerson.currency': f.currency,
    'groupSize.min': f.groupMin,
    'groupSize.max': f.groupMax,
    included: f.included,
    notIncluded: f.notIncluded,
    cancellationPolicy: f.cancellationPolicy,
    guideIds: f.guideIds,
    coverImage: f.coverImage,
    'coverImage.alt': f.coverImage,
    'seo.title': t.admin.seo.title,
    'seo.description': t.admin.seo.description,
  };
  const labelFor = (path: string) => labels[path] ?? labels[path.replace(/\.\d+$/, '')];

  return (
    <ContentForm
      formId="package-form"
      id={id}
      version={version}
      initial={initial}
      action={savePackage}
      copy={l}
      fieldOrder={FIELD_ORDER}
      labelFor={labelFor}
      publish={
        publish
          ? { ...publish, statusAction: changePackageStatus, deleteAction: deletePackage }
          : undefined
      }
    >
      {({ values, err, markEdited }) => (
        <>
          <FormSection title={l.sections.basics.title} description={l.sections.basics.description}>
            <NameSlugFields
              namePath="title"
              nameLabel={f.title}
              nameMaxLength={120}
              slugLabel={f.slug}
              defaultName={values.title}
              defaultSlug={values.slug}
              pathPrefix="/packages/"
              isPublished={isPublished}
              nameError={err('title')}
              slugError={err('slug')}
              onEdit={markEdited}
            />
            <WhereFields
              values={values}
              destinations={destinations.map((d) => ({ value: d.id, label: named(d) }))}
              routes={routes.map((r) => ({ ...r, label: named(r) }))}
              err={err}
            />
          </FormSection>

          <FormSection title={l.sections.price.title} description={l.sections.price.description}>
            <div className="grid gap-5 sm:grid-cols-[1fr_14rem]">
              <TextField
                path="pricePerPerson.amount"
                label={f.price}
                hint={f.priceHint}
                defaultValue={values.price}
                maxLength={14}
                inputMode="decimal"
                error={err('pricePerPerson.amount')}
              />
              <SelectField
                path="pricePerPerson.currency"
                label={f.currency}
                defaultValue={values.currency}
                options={currencySchema.options.map((c) => ({ value: c, label: l.currencies[c] }))}
                error={err('pricePerPerson.currency')}
              />
            </div>
            <div className="grid grid-cols-2 gap-5 sm:max-w-md">
              <TextField
                path="groupSize.min"
                label={f.groupMin}
                defaultValue={values.groupMin}
                maxLength={2}
                inputMode="numeric"
                error={err('groupSize.min')}
              />
              <TextField
                path="groupSize.max"
                label={f.groupMax}
                defaultValue={values.groupMax}
                maxLength={2}
                inputMode="numeric"
                error={err('groupSize.max')}
              />
            </div>
          </FormSection>

          <FormSection
            title={l.sections.included.title}
            description={l.sections.included.description}
          >
            {(['included', 'notIncluded'] as const).map((name) => (
              <ListField
                key={name}
                id={fieldId(name)}
                name={name}
                label={f[name]}
                error={err(name)}
                defaultValue={values[name]}
                max={30}
                maxLength={200}
                addLabel={f.addItem}
                itemLabel={f.itemLabel}
                removeLabel={f.removeItem}
                onEdit={markEdited}
              />
            ))}
          </FormSection>

          <FormSection title={l.sections.policy.title} description={l.sections.policy.description}>
            <RichTextField
              id={fieldId('cancellationPolicy')}
              name="cancellationPolicy"
              label={f.cancellationPolicy}
              defaultValue={values.cancellationPolicy}
              maxLength={3000}
              error={err('cancellationPolicy')}
              isOptional
              onChange={markEdited}
            />
          </FormSection>

          <FormSection title={l.sections.guides.title} description={l.sections.guides.description}>
            <SelectField
              path="leadGuideId"
              label={f.leadGuideId}
              placeholder={f.noLead}
              defaultValue={values.leadGuideId}
              options={guides.map((g) => ({ value: g.id, label: named(g) }))}
              error={err('guideIds.0')}
              isOptional
            />
            <CheckboxGroup
              path="guideIds"
              label={f.guideIds}
              options={guides.map((g) => ({ value: g.id, label: named(g) }))}
              defaultValue={values.guideIds}
              error={err('guideIds')}
              isOptional
            />
          </FormSection>

          <FormSection title={l.sections.photo.title} description={l.sections.photo.description}>
            <ImagePicker
              name="coverImage"
              label={f.coverImage}
              value={values.coverImage}
              options={media}
              altError={err('coverImage.alt') ?? err('coverImage.mediaId')}
              upload={upload}
              onUploaded={addMedia}
              onChange={markEdited}
            />
          </FormSection>

          <FormSection title={l.sections.seo.title} description={l.sections.seo.description}>
            <SeoFields
              title={values.seoTitle}
              description={values.seoDescription}
              err={err}
              onEdit={markEdited}
            />
          </FormSection>
        </>
      )}
    </ContentForm>
  );
}

/** Destination, then only its routes, then the number of days (with the route's as a hint). */
function WhereFields({
  values,
  destinations,
  routes,
  err,
}: {
  values: PackageFormValues;
  destinations: Array<{ value: string; label: string }>;
  routes: Array<{ id: string; label: string; destinationId: string; days: number }>;
  err: (path: string) => string | undefined;
}) {
  const f = getDictionary('en').admin.packages.fields;
  const [destinationId, setDestinationId] = useState(values.destinationId);
  const [routeId, setRouteId] = useState(values.routeId);
  const mine = routes.filter((r) => r.destinationId === destinationId);
  const route = mine.find((r) => r.id === routeId);
  const routeError = err('routeId');
  const destinationError = err('destinationId');
  return (
    <>
      <AdminField id={fieldId('destinationId')} label={f.destinationId} error={destinationError}>
        <select
          name="destinationId"
          value={destinationId}
          onChange={(e) => setDestinationId(e.target.value)}
          {...fieldA11y(fieldId('destinationId'), { error: destinationError })}
          className={controlStyles}
        >
          <option value="">{f.chooseDestination}</option>
          {destinations.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      </AdminField>
      <AdminField
        id={fieldId('routeId')}
        label={f.routeId}
        hint={destinationId && mine.length === 0 ? f.noRoutes : f.routeHint}
        error={routeError}
      >
        <select
          name="routeId"
          value={route ? routeId : ''}
          onChange={(e) => setRouteId(e.target.value)}
          {...fieldA11y(fieldId('routeId'), {
            hint: destinationId && mine.length === 0 ? f.noRoutes : f.routeHint,
            error: routeError,
          })}
          className={controlStyles}
        >
          <option value="">{f.chooseRoute}</option>
          {mine.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </AdminField>
      <TextField
        path="durationDays"
        label={f.durationDays}
        hint={route ? f.durationHint(route.days) : undefined}
        defaultValue={values.durationDays}
        maxLength={2}
        inputMode="numeric"
        error={err('durationDays')}
        className="sm:max-w-48"
      />
    </>
  );
}
