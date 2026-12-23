'use client';

import {
  changeTestimonialStatus,
  deleteTestimonial,
  saveTestimonial,
} from '@/app/admin/(panel)/testimonials/actions';
import { ContentForm } from '@/components/admin/content/ContentForm';
import { SelectField, TextField, useMediaOptions } from '@/components/admin/content/fields';
import type { PublishPanelProps } from '@/components/admin/content/PublishPanel';
import { CountedInput } from '@/components/admin/CountedInput';
import { FormSection } from '@/components/admin/FormSection';
import { ImagePicker, type MediaOption } from '@/components/admin/ImagePicker';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { fieldId } from '@/lib/admin/field-ids';
import type { TestimonialFormValues } from '@/lib/admin/testimonial-form';
import { countryOptions } from '@/lib/countries';

const FIELD_ORDER = [
  'authorName',
  'authorCountry',
  'quote',
  'rating',
  'tripMonth',
  'destinationId',
  'packageId',
  'photo',
  'consent',
  'consent.givenAt',
  'consent.method',
] as const;

type Place = { id: string; name: string };

export type TestimonialFormProps = {
  id: string | null;
  version: number | null;
  initial: TestimonialFormValues;
  destinations: Place[];
  packages: Place[];
  media: MediaOption[];
  publish?: Pick<PublishPanelProps, 'id' | 'version' | 'status' | 'updatedAt' | 'isDeletable'>;
};

const countries = countryOptions();

/** Create or edit a testimonial. Publishing needs the traveller's consent; the backend enforces it. */
export function TestimonialForm({
  id,
  version,
  initial,
  destinations,
  packages,
  media: initialMedia,
  publish,
}: TestimonialFormProps) {
  const l = getDictionary('en').admin.testimonials;
  const f = l.fields;
  const { media, upload, addMedia } = useMediaOptions(initialMedia);
  const labels: Record<string, string> = {
    authorName: f.authorName,
    authorCountry: f.authorCountry,
    quote: f.quote,
    rating: f.rating,
    tripMonth: f.tripMonth,
    destinationId: f.destinationId,
    packageId: f.packageId,
    photo: f.photo,
    'photo.alt': f.photo,
    'photo.mediaId': f.photo,
    consent: l.sections.consent.title,
    'consent.givenAt': f.consentGivenAt,
    'consent.method': f.consentMethod,
  };

  return (
    <ContentForm
      formId="testimonial-form"
      id={id}
      version={version}
      initial={initial}
      action={saveTestimonial}
      copy={l}
      fieldOrder={FIELD_ORDER}
      labelFor={(path) => labels[path]}
      publish={
        publish
          ? { ...publish, statusAction: changeTestimonialStatus, deleteAction: deleteTestimonial }
          : undefined
      }
    >
      {({ values, err, markEdited }) => (
        <>
          <p className="flex max-w-3xl gap-2 rounded-control border border-marigold-400 bg-marigold-100 px-3 py-2 text-stone-900">
            <Icon name="info" className="mt-0.5 size-5 shrink-0" />
            {l.honesty}
          </p>

          <FormSection title={l.sections.words.title} description={l.sections.words.description}>
            <TextField
              path="authorName"
              label={f.authorName}
              hint={f.authorNameHint}
              defaultValue={values.authorName}
              maxLength={60}
              error={err('authorName')}
            />
            <SelectField
              path="authorCountry"
              label={f.authorCountry}
              placeholder={f.chooseCountry}
              defaultValue={values.authorCountry}
              options={countries.map((c) => ({ value: c.code, label: c.name }))}
              error={err('authorCountry')}
            />
            <CountedInput
              id={fieldId('quote')}
              name="quote"
              label={f.quote}
              error={err('quote')}
              defaultValue={values.quote}
              maxLength={1000}
              isMultiline
              onEdit={markEdited}
            />
            <SelectField
              path="rating"
              label={f.rating}
              hint={f.ratingHint}
              defaultValue={values.rating}
              options={[
                { value: '', label: f.noRating },
                ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: f.stars(n) })),
              ]}
              error={err('rating')}
              isOptional
            />
          </FormSection>

          <FormSection title={l.sections.trip.title} description={l.sections.trip.description}>
            <TextField
              path="tripMonth"
              label={f.tripMonth}
              hint={f.tripMonthHint}
              defaultValue={values.tripMonth}
              maxLength={7}
              type="month"
              error={err('tripMonth')}
              className="sm:max-w-64"
            />
            <SelectField
              path="destinationId"
              label={f.destinationId}
              defaultValue={values.destinationId}
              options={[
                { value: '', label: f.none },
                ...destinations.map((d) => ({ value: d.id, label: d.name })),
              ]}
              error={err('destinationId')}
              isOptional
            />
            <SelectField
              path="packageId"
              label={f.packageId}
              defaultValue={values.packageId}
              options={[
                { value: '', label: f.none },
                ...packages.map((p) => ({ value: p.id, label: p.name })),
              ]}
              error={err('packageId')}
              isOptional
            />
            <div className="flex flex-col gap-1.5">
              <ImagePicker
                name="photo"
                label={f.photo}
                value={values.photo}
                options={media}
                altError={err('photo.alt') ?? err('photo.mediaId')}
                upload={upload}
                onUploaded={addMedia}
                onChange={markEdited}
              />
              <p className="text-sm text-stone-700">{f.photoHint}</p>
            </div>
          </FormSection>

          <FormSection
            title={l.sections.consent.title}
            description={l.sections.consent.description}
          >
            {err('consent') ? (
              <p id={fieldId('consent')} role="alert" className="font-semibold text-brick-700">
                {err('consent')}
              </p>
            ) : null}
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                path="consent.givenAt"
                label={f.consentGivenAt}
                defaultValue={values.consentGivenAt}
                maxLength={10}
                type="date"
                isOptional
                error={err('consent.givenAt')}
              />
              <SelectField
                path="consent.method"
                label={f.consentMethod}
                defaultValue={values.consentMethod}
                options={[
                  { value: '', label: f.chooseMethod },
                  ...(['email', 'form', 'written'] as const).map((m) => ({
                    value: m,
                    label: f.methods[m],
                  })),
                ]}
                error={err('consent.method')}
                isOptional
              />
            </div>
          </FormSection>
        </>
      )}
    </ContentForm>
  );
}
