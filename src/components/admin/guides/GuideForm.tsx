'use client';

import { changeGuideStatus, deleteGuide, saveGuide } from '@/app/admin/(panel)/guides/actions';
import { ContentForm } from '@/components/admin/content/ContentForm';
import {
  CheckboxGroup,
  NameSlugFields,
  SelectField,
  TextField,
  useMediaOptions,
} from '@/components/admin/content/fields';
import type { PublishPanelProps } from '@/components/admin/content/PublishPanel';
import { CountedInput } from '@/components/admin/CountedInput';
import { FormSection } from '@/components/admin/FormSection';
import { ImagePicker, type MediaOption } from '@/components/admin/ImagePicker';
import { RichTextField } from '@/components/admin/RichTextField';
import { getDictionary } from '@/i18n';
import { fieldId } from '@/lib/admin/field-ids';
import { GUIDE_LANGUAGES, type GuideFormValues } from '@/lib/admin/guide-form';
import { languageName } from '@/lib/format';
import { guideAvailabilitySchema } from '@/lib/schemas';

const FIELD_ORDER = [
  'name',
  'slug',
  'photo',
  'bio',
  'languages',
  'yearsExperience',
  'destinationIds',
  'availability',
  'availabilityNote',
  'licenceNumber',
  'contact.phone',
  'contact.email',
] as const;

export type GuideFormProps = {
  id: string | null;
  version: number | null;
  isPublished: boolean;
  initial: GuideFormValues;
  destinations: Array<{ id: string; name: string }>;
  media: MediaOption[];
  publish?: Pick<PublishPanelProps, 'id' | 'version' | 'status' | 'updatedAt' | 'isDeletable'>;
};

/** Create or edit a guide. The Private section never reaches the public site. */
export function GuideForm({
  id,
  version,
  isPublished,
  initial,
  destinations,
  media: initialMedia,
  publish,
}: GuideFormProps) {
  const l = getDictionary('en').admin.guides;
  const f = l.fields;
  const { media, upload, addMedia } = useMediaOptions(initialMedia);
  const languages = [...new Set([...GUIDE_LANGUAGES, ...initial.languages])];

  const labels: Record<string, string> = {
    name: f.name,
    slug: f.slug,
    photo: f.photo,
    'photo.alt': f.photo,
    'photo.mediaId': f.photo,
    bio: f.bio,
    languages: f.languages,
    yearsExperience: f.yearsExperience,
    destinationIds: f.destinationIds,
    availability: f.availability,
    availabilityNote: f.availabilityNote,
    licenceNumber: f.licenceNumber,
    'contact.phone': f.phone,
    'contact.email': f.email,
  };
  const labelFor = (path: string) =>
    labels[path] ?? (path.startsWith('destinationIds.') ? f.destinationIds : undefined);

  return (
    <ContentForm
      formId="guide-form"
      id={id}
      version={version}
      initial={initial}
      action={saveGuide}
      copy={l}
      fieldOrder={FIELD_ORDER}
      labelFor={labelFor}
      publish={
        publish
          ? { ...publish, statusAction: changeGuideStatus, deleteAction: deleteGuide }
          : undefined
      }
    >
      {({ values, err, markEdited }) => (
        <>
          <FormSection title={l.sections.basics.title} description={l.sections.basics.description}>
            <NameSlugFields
              namePath="name"
              nameLabel={f.name}
              nameMaxLength={80}
              slugLabel={f.slug}
              defaultName={values.name}
              defaultSlug={values.slug}
              pathPrefix="/guides/"
              isPublished={isPublished}
              nameError={err('name')}
              slugError={err('slug')}
              onEdit={markEdited}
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

          <FormSection title={l.sections.about.title} description={l.sections.about.description}>
            <RichTextField
              id={fieldId('bio')}
              name="bio"
              label={f.bio}
              defaultValue={values.bio}
              maxLength={2000}
              error={err('bio')}
              isOptional
              onChange={markEdited}
            />
            <CheckboxGroup
              path="languages"
              label={f.languages}
              options={languages.map((code) => ({ value: code, label: languageName(code) }))}
              defaultValue={values.languages}
              error={err('languages')}
            />
            <TextField
              path="yearsExperience"
              label={f.yearsExperience}
              defaultValue={values.yearsExperience}
              maxLength={2}
              inputMode="numeric"
              error={err('yearsExperience')}
              className="sm:max-w-48"
            />
            {destinations.length > 0 ? (
              <CheckboxGroup
                path="destinationIds"
                label={f.destinationIds}
                hint={f.destinationsHint}
                options={destinations.map((d) => ({ value: d.id, label: d.name }))}
                defaultValue={values.destinationIds}
                error={err('destinationIds')}
                isOptional
              />
            ) : (
              <p className="text-stone-700">{f.noDestinations}</p>
            )}
          </FormSection>

          <FormSection
            title={l.sections.availability.title}
            description={l.sections.availability.description}
          >
            <SelectField
              path="availability"
              label={f.availability}
              defaultValue={values.availability}
              options={guideAvailabilitySchema.options.map((a) => ({
                value: a,
                label: l.availability[a],
              }))}
              error={err('availability')}
            />
            <CountedInput
              id={fieldId('availabilityNote')}
              name="availabilityNote"
              label={f.availabilityNote}
              hint={f.availabilityNoteHint}
              error={err('availabilityNote')}
              defaultValue={values.availabilityNote}
              maxLength={200}
              isOptional
              onEdit={markEdited}
            />
          </FormSection>

          <FormSection
            title={l.sections.private.title}
            description={l.sections.private.description}
          >
            <TextField
              path="licenceNumber"
              label={f.licenceNumber}
              defaultValue={values.licenceNumber}
              maxLength={40}
              isOptional
              error={err('licenceNumber')}
            />
            <TextField
              path="contact.phone"
              label={f.phone}
              hint={f.phoneHint}
              defaultValue={values.phone}
              maxLength={24}
              type="tel"
              inputMode="tel"
              isOptional
              error={err('contact.phone')}
            />
            <TextField
              path="contact.email"
              label={f.email}
              defaultValue={values.email}
              maxLength={254}
              type="email"
              inputMode="email"
              isOptional
              error={err('contact.email')}
            />
          </FormSection>
        </>
      )}
    </ContentForm>
  );
}
