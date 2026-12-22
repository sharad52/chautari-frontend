'use client';

import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { saveDestination } from '@/app/admin/(panel)/destinations/actions';
import { getUploadToken } from '@/app/admin/media-actions';
import { AdminField, fieldA11y } from '@/components/admin/AdminField';
import { CountedInput } from '@/components/admin/CountedInput';
import { ErrorSummary } from '@/components/admin/ErrorSummary';
import { FormSection } from '@/components/admin/FormSection';
import { GalleryField } from '@/components/admin/GalleryField';
import { ImagePicker, type MediaOption } from '@/components/admin/ImagePicker';
import { createUploader } from '@/components/admin/imageUpload';
import { ListField } from '@/components/admin/ListField';
import { RichTextField } from '@/components/admin/RichTextField';
import { SaveBar } from '@/components/admin/SaveBar';
import { SlugField } from '@/components/admin/SlugField';
import { useHydrated } from '@/components/admin/useHydrated';
import { useUnsavedChanges } from '@/components/admin/useUnsavedChanges';
import { Button } from '@/components/ui/Button';
import { controlStyles } from '@/components/ui/formStyles';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import type { DestinationFormValues } from '@/lib/admin/destination-form';
import { fieldId } from '@/lib/admin/field-ids';
import { cn } from '@/lib/cn';
import type { DestinationFormState } from '@/server/admin/destination-save';
import { difficulties } from '@/types/domain';
import { ConflictBanner } from './ConflictBanner';
import { PublishPanel, type PublishPanelProps } from './PublishPanel';

const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
const idle: DestinationFormState = { status: 'idle' };
const FORM_ID = 'destination-form';
/** Field paths in screen order, so the error summary reads top to bottom. */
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
  'coverImage',
  'gallery',
  'seo',
];
const rank = (path: string) => {
  const i = FIELD_ORDER.findIndex((f) => path === f || path.startsWith(`${f}.`));
  return i === -1 ? FIELD_ORDER.length : i;
};
const inScreenOrder = (errors: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(errors).sort(
      ([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, 'en', { numeric: true }),
    ),
  );

export type DestinationFormProps = {
  /** Null for a new destination. */
  id: string | null;
  version: number | null;
  isPublished: boolean;
  initial: DestinationFormValues;
  regions: Array<{ id: string; name: string }>;
  media: MediaOption[];
  /** The stored item's status and actions; leave out for a new destination. */
  publish?: Omit<PublishPanelProps, 'isDirty'>;
};

/**
 * Create or edit a destination, in sections. The server checks everything
 * again; this form keeps what the owner typed through every error, including
 * an edit conflict.
 */
export function DestinationForm({
  id,
  version,
  isPublished,
  initial,
  regions,
  media: initialMedia,
  publish,
}: DestinationFormProps) {
  const t = getDictionary('en');
  const l = t.admin.destinations;
  const f = l.fields;
  const [state, formAction, pending] = useActionState(saveDestination, idle);
  // Admin forms need JavaScript: until it runs, the fields stay disabled so nothing typed is lost.
  const hydrated = useHydrated();

  // What the fields start from: the stored item, or "their version" after a conflict.
  const [base, setBase] = useState({ values: initial, version });
  const [dismissed, setDismissed] = useState<DestinationFormState | null>(null);
  const [edited, setEdited] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [versionToSend, setVersionToSend] = useState(version);
  const [media, setMedia] = useState(initialMedia);
  const [seenState, setSeenState] = useState(state);
  const formRef = useRef<HTMLFormElement>(null);
  const submitAfterRender = useRef(false);

  // Each answer from the server redraws the fields from the values it echoed back.
  if (state !== seenState) {
    setSeenState(state);
    setFormKey((k) => k + 1);
  }
  const active = state === dismissed ? idle : state;
  const values = active.status === 'idle' ? base.values : active.values;
  const fieldErrors = active.status === 'invalid' ? inScreenOrder(active.fieldErrors) : {};
  const [name, setName] = useState(values.name);
  const [nameKey, setNameKey] = useState(formKey);
  if (nameKey !== formKey) {
    setNameKey(formKey);
    setName(values.name);
  }

  const isDirty = edited || active.status !== 'idle';
  useUnsavedChanges(isDirty && !pending);
  const upload = useMemo(() => createUploader(getUploadToken), []);
  const addMedia = (o: MediaOption) =>
    setMedia((xs) => (xs.some((x) => x.mediaId === o.mediaId) ? xs : [o, ...xs]));
  const markEdited = () => setEdited(true);

  useEffect(() => {
    if (!submitAfterRender.current) return;
    submitAfterRender.current = false;
    formRef.current?.requestSubmit();
  });

  function reset(next: { values: DestinationFormValues; version: number | null }) {
    setBase(next);
    setVersionToSend(next.version);
    setDismissed(state);
    setEdited(false);
    setFormKey((k) => k + 1);
  }

  const err = (path: string) => fieldErrors[path];
  const labelFor = (path: string): string | undefined => {
    const gallery = /^gallery\.(\d+)\./.exec(path);
    if (gallery) return l.gallery.alt(Number(gallery[1]) + 1);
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
      'seo.title': f.seoTitle,
      'seo.description': f.seoDescription,
    };
    return map[path];
  };

  const text = (
    path: string,
    label: string,
    opts: { defaultValue: string; maxLength: number; hint?: string; inputMode?: 'numeric' },
  ) => {
    const id = fieldId(path);
    return (
      <AdminField id={id} label={label} hint={opts.hint} error={err(path)}>
        <input
          name={path}
          defaultValue={opts.defaultValue}
          maxLength={opts.maxLength}
          inputMode={opts.inputMode}
          {...fieldA11y(id, { hint: opts.hint, error: err(path) })}
          className={controlStyles}
        />
      </AdminField>
    );
  };
  const select = (
    path: string,
    label: string,
    placeholder: string,
    defaultValue: string,
    options: Array<{ value: string; label: string }>,
  ) => {
    const id = fieldId(path);
    return (
      <AdminField id={id} label={label} error={err(path)}>
        <select
          name={path}
          defaultValue={defaultValue}
          {...fieldA11y(id, { error: err(path) })}
          className={controlStyles}
        >
          <option value="">{placeholder}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </AdminField>
    );
  };
  const daysError = err('typicalDays.min') ?? err('typicalDays.max');

  return (
    <div className="flex flex-col gap-6">
      {active.status === 'invalid' ? (
        <ErrorSummary
          title={l.errors.summaryTitle(Object.keys(fieldErrors).length)}
          errors={fieldErrors}
          labels={labelFor}
          focusKey={state}
        />
      ) : null}
      {active.status === 'error' ? (
        <p
          role="alert"
          className="flex gap-2 rounded-card border-2 border-brick-600 bg-brick-100 p-4 font-semibold text-brick-700"
        >
          <Icon name="info" className="mt-0.5 size-5 shrink-0" />
          {active.message}
        </p>
      ) : null}
      {publish ? <PublishPanel {...publish} isDirty={isDirty} /> : null}
      {active.status === 'conflict' ? (
        <ConflictBanner
          changed={active.changed.map((k) => labelFor(conflictPath(k)) ?? k)}
          onKeepMine={() => {
            setVersionToSend(active.theirsVersion);
            submitAfterRender.current = true;
          }}
          onLoadTheirs={() => {
            if (window.confirm(l.conflict.loadTheirsConfirm)) {
              reset({ values: active.theirs, version: active.theirsVersion });
            }
          }}
        />
      ) : null}

      <form
        id={FORM_ID}
        ref={formRef}
        key={formKey}
        action={formAction}
        onInput={markEdited}
        noValidate
        className="flex flex-col"
      >
        <fieldset disabled={!hydrated} aria-busy={!hydrated} className="flex min-w-0 flex-col">
          {id ? <input type="hidden" name="id" value={id} /> : null}
          {versionToSend !== null ? (
            <input type="hidden" name="version" value={versionToSend} />
          ) : null}

          <FormSection title={l.sections.basics.title} description={l.sections.basics.description}>
            <AdminField id={fieldId('name')} label={f.name} error={err('name')}>
              <input
                name="name"
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
                {...fieldA11y(fieldId('name'), { error: err('name') })}
                className={controlStyles}
              />
            </AdminField>
            <SlugField
              id={fieldId('slug')}
              name="slug"
              label={f.slug}
              sourceName={name}
              defaultValue={values.slug}
              pathPrefix="/destinations/"
              isPublished={isPublished}
              error={err('slug')}
              onEdit={markEdited}
            />
            {select(
              'regionId',
              f.regionId,
              f.chooseRegion,
              values.regionId,
              regions.map((r) => ({ value: r.id, label: r.name })),
            )}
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
            {select(
              'difficulty',
              f.difficulty,
              f.chooseDifficulty,
              values.difficulty,
              difficulties.map((d) => ({ value: d, label: t.difficulty[d] })),
            )}
            <AdminField id={fieldId('typicalDays')} label={f.typicalDays} error={daysError} isGroup>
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
                        aria-describedby={daysError ? `${fieldId('typicalDays')}-error` : undefined}
                        className={controlStyles}
                      />
                    </div>
                  );
                })}
              </div>
            </AdminField>
            {text('maxAltitudeM', f.maxAltitudeM, {
              defaultValue: values.maxAltitudeM,
              maxLength: 4,
              inputMode: 'numeric',
            })}
            <AdminField
              id={fieldId('bestSeasons')}
              label={f.bestSeasons}
              error={err('bestSeasons')}
              isGroup
            >
              <div className="flex flex-wrap gap-x-6 gap-y-1">
                {SEASONS.map((s) => (
                  <label key={s} className="flex min-h-11 items-center gap-2.5 text-stone-900">
                    <input
                      type="checkbox"
                      name="bestSeasons"
                      value={s}
                      defaultChecked={values.bestSeasons.includes(s)}
                      className="size-5 accent-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                    />
                    {t.seasons[s]}
                  </label>
                ))}
              </div>
            </AdminField>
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
            <div className={cn('grid gap-5 sm:grid-cols-2')}>
              {text('startPoint', f.startPoint, { defaultValue: values.startPoint, maxLength: 80 })}
              {text('endPoint', f.endPoint, { defaultValue: values.endPoint, maxLength: 80 })}
            </div>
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
            <CountedInput
              id={fieldId('seo.title')}
              name="seo.title"
              label={f.seoTitle}
              error={err('seo.title')}
              defaultValue={values.seoTitle}
              maxLength={60}
              isOptional
              onEdit={markEdited}
            />
            <CountedInput
              id={fieldId('seo.description')}
              name="seo.description"
              label={f.seoDescription}
              error={err('seo.description')}
              defaultValue={values.seoDescription}
              maxLength={160}
              isOptional
              isMultiline
              onEdit={markEdited}
            />
          </FormSection>

          <div className="flex flex-wrap gap-3 border-t border-stone-200 pt-6">
            <Button
              type="submit"
              label={id ? l.actions.save : l.actions.create}
              isLoading={pending}
            />
          </div>
        </fieldset>

        <SaveBar
          formId={FORM_ID}
          isDirty={isDirty}
          state={pending ? 'saving' : active.status === 'idle' ? 'idle' : 'error'}
          errorMessage={
            active.status === 'conflict'
              ? l.conflict.title
              : active.status === 'error'
                ? active.message
                : active.status === 'invalid'
                  ? l.errors.summaryTitle(Object.keys(fieldErrors).length)
                  : undefined
          }
          onDiscard={() => reset({ values: initial, version })}
        />
      </form>
    </div>
  );
}

/** The form path for a values key, to reuse the field labels. */
function conflictPath(k: keyof DestinationFormValues): string {
  const map: Partial<Record<keyof DestinationFormValues, string>> = {
    typicalDaysMin: 'typicalDays.min',
    typicalDaysMax: 'typicalDays.max',
    seoTitle: 'seo.title',
    seoDescription: 'seo.description',
    gallery: 'gallery.0.alt',
  };
  return map[k] ?? k;
}
