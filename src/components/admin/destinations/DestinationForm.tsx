'use client';

import {
  changeDestinationStatus,
  deleteDestination,
  saveDestination,
} from '@/app/admin/(panel)/destinations/actions';
import { AdminField } from '@/components/admin/AdminField';
import { ContentForm } from '@/components/admin/content/ContentForm';
import {
  CheckboxGroup,
  NameSlugFields,
  SeoFields,
  SelectField,
  TextField,
  useMediaOptions,
} from '@/components/admin/content/fields';
import type { PublishPanelProps } from '@/components/admin/content/PublishPanel';
import { CountedInput } from '@/components/admin/CountedInput';
import { FormSection } from '@/components/admin/FormSection';
import { GalleryField } from '@/components/admin/GalleryField';
import { ImagePicker, type MediaOption } from '@/components/admin/ImagePicker';
import { ListField } from '@/components/admin/ListField';
import { RichTextField } from '@/components/admin/RichTextField';
import { controlStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import type { DestinationFormValues } from '@/lib/admin/destination-form';
import { fieldId } from '@/lib/admin/field-ids';
import { difficulties } from '@/types/domain';

const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
const FIELD_ORDER = [
  'name',
  'slug',
  'regionId',
  'summary',
  'description',
  'difficulty',
  'typicalDays',
  'maxAltitudeM',
  'bestSeasons',
  'permits',
  'startPoint',
  'endPoint',
  'referenceRouteId',
  'coverImage',
  'gallery',
  'seo',
] as const;
const CONFLICT_PATHS: Record<string, string> = {
  typicalDaysMin: 'typicalDays.min',
  typicalDaysMax: 'typicalDays.max',
  seoTitle: 'seo.title',
  seoDescription: 'seo.description',
  gallery: 'gallery.0.alt',
};

export type DestinationFormProps = {
  /** Null for a new destination. */
  id: string | null;
  version: number | null;
  isPublished: boolean;
  initial: DestinationFormValues;
  regions: Array<{ id: string; name: string }>;
  /** This destination's routes; empty for a new destination. */
  routes: Array<{ id: string; name: string; status: string }>;
  media: MediaOption[];
  /** The stored item's status; leave out for a new destination. */
  publish?: Pick<PublishPanelProps, 'id' | 'version' | 'status' | 'updatedAt' | 'isDeletable'>;
};

/** Create or edit a destination, in sections (docs/architecture/admin-module-pattern.md). */
export function DestinationForm({
  id,
  version,
  isPublished,
  initial,
  regions,
  routes,
  media: initialMedia,
  publish,
}: DestinationFormProps) {
  const t = getDictionary('en');
  const l = t.admin.destinations;
  const f = l.fields;
  const { media, upload, addMedia } = useMediaOptions(initialMedia);

  const labelFor = (path: string): string | undefined => {
    const gallery = /^gallery\.(\d+)\./.exec(path);
    if (gallery) return t.admin.gallery.alt(Number(gallery[1]) + 1);
    if (path.startsWith('coverImage')) return f.coverImage;
    if (path.startsWith('permits')) return f.permits;
    const map: Record<string, string> = {
      name: f.name,
      slug: f.slug,
      regionId: f.regionId,
      summary: f.summary,
      description: f.description,
      difficulty: f.difficulty,
      'typicalDays.min': `${f.typicalDays}: ${f.typicalDaysMin}`,
      'typicalDays.max': `${f.typicalDays}: ${f.typicalDaysMax}`,
      maxAltitudeM: f.maxAltitudeM,
      bestSeasons: f.bestSeasons,
      startPoint: f.startPoint,
      endPoint: f.endPoint,
      referenceRouteId: f.referenceRouteId,
      'seo.title': f.seoTitle,
      'seo.description': f.seoDescription,
    };
    return map[path];
  };

  return (
    <ContentForm
      formId="destination-form"
      id={id}
      version={version}
      initial={initial}
      action={saveDestination}
      copy={l}
      fieldOrder={FIELD_ORDER}
      labelFor={labelFor}
      conflictPath={(k) => CONFLICT_PATHS[k] ?? k}
      publish={
        publish
          ? { ...publish, statusAction: changeDestinationStatus, deleteAction: deleteDestination }
          : undefined
      }
    >
      {({ values, err, fieldErrors, markEdited }) => {
        const daysError = err('typicalDays.min') ?? err('typicalDays.max');
        return (
          <>
            <FormSection
              title={l.sections.basics.title}
              description={l.sections.basics.description}
            >
              <NameSlugFields
                namePath="name"
                nameLabel={f.name}
                nameMaxLength={80}
                slugLabel={f.slug}
                defaultName={values.name}
                defaultSlug={values.slug}
                pathPrefix="/destinations/"
                isPublished={isPublished}
                nameError={err('name')}
                slugError={err('slug')}
                onEdit={markEdited}
              />
              <SelectField
                path="regionId"
                label={f.regionId}
                placeholder={f.chooseRegion}
                defaultValue={values.regionId}
                options={regions.map((r) => ({ value: r.id, label: r.name }))}
                error={err('regionId')}
              />
              <CountedInput
                id={fieldId('summary')}
                name="summary"
                label={f.summary}
                hint={f.summaryHint}
                error={err('summary')}
                defaultValue={values.summary}
                maxLength={300}
                isMultiline
                onEdit={markEdited}
              />
            </FormSection>

            <FormSection
              title={l.sections.details.title}
              description={l.sections.details.description}
            >
              <RichTextField
                id={fieldId('description')}
                name="description"
                label={f.description}
                defaultValue={values.description}
                maxLength={10_000}
                error={err('description')}
                isOptional
                onChange={markEdited}
              />
              <SelectField
                path="difficulty"
                label={f.difficulty}
                placeholder={f.chooseDifficulty}
                defaultValue={values.difficulty}
                options={difficulties.map((d) => ({ value: d, label: t.difficulty[d] }))}
                error={err('difficulty')}
              />
              <AdminField
                id={fieldId('typicalDays')}
                label={f.typicalDays}
                error={daysError}
                isGroup
              >
                <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
                  {(['min', 'max'] as const).map((k) => {
                    const path = `typicalDays.${k}`;
                    const fid = fieldId(path);
                    return (
                      <div key={k} className="flex flex-col gap-1.5">
                        <label htmlFor={fid} className="text-sm font-semibold text-stone-900">
                          {k === 'min' ? f.typicalDaysMin : f.typicalDaysMax}
                        </label>
                        <input
                          id={fid}
                          name={path}
                          inputMode="numeric"
                          defaultValue={k === 'min' ? values.typicalDaysMin : values.typicalDaysMax}
                          maxLength={3}
                          aria-invalid={err(path) ? true : undefined}
                          aria-describedby={
                            daysError ? `${fieldId('typicalDays')}-error` : undefined
                          }
                          className={controlStyles}
                        />
                      </div>
                    );
                  })}
                </div>
              </AdminField>
              <TextField
                path="maxAltitudeM"
                label={f.maxAltitudeM}
                defaultValue={values.maxAltitudeM}
                maxLength={4}
                inputMode="numeric"
                error={err('maxAltitudeM')}
              />
              <CheckboxGroup
                path="bestSeasons"
                label={f.bestSeasons}
                options={SEASONS.map((s) => ({ value: s, label: t.seasons[s] }))}
                defaultValue={values.bestSeasons}
                error={err('bestSeasons')}
              />
              <ListField
                id={fieldId('permits')}
                name="permits"
                label={f.permits}
                hint={f.permitsHint}
                error={err('permits')}
                defaultValue={values.permits}
                max={10}
                maxLength={80}
                addLabel={f.addPermit}
                itemLabel={f.permitLabel}
                removeLabel={f.removePermit}
                onEdit={markEdited}
              />
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField
                  path="startPoint"
                  label={f.startPoint}
                  defaultValue={values.startPoint}
                  maxLength={80}
                  error={err('startPoint')}
                />
                <TextField
                  path="endPoint"
                  label={f.endPoint}
                  defaultValue={values.endPoint}
                  maxLength={80}
                  error={err('endPoint')}
                />
              </div>
              <SelectField
                path="referenceRouteId"
                label={f.referenceRouteId}
                placeholder={f.noRoute}
                defaultValue={values.referenceRouteId}
                options={routes.map((r) => ({
                  value: r.id,
                  label: r.status === 'draft' ? t.admin.draftOption(r.name) : r.name,
                }))}
                hint={id ? f.routeHint : f.routeNew}
                isOptional
                error={err('referenceRouteId')}
              />
            </FormSection>

            <FormSection title={l.sections.media.title} description={l.sections.media.description}>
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
              <GalleryField
                name="gallery"
                label={f.gallery}
                defaultValue={values.gallery}
                options={media}
                max={20}
                errors={fieldErrors}
                upload={upload}
                onUploaded={addMedia}
                onEdit={markEdited}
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
        );
      }}
    </ContentForm>
  );
}
