'use client';

import { useActionState } from 'react';
import { saveSettings } from '@/app/admin/(panel)/settings/actions';
import { CountedInput } from '@/components/admin/CountedInput';
import { ErrorSummary } from '@/components/admin/ErrorSummary';
import { FormSection } from '@/components/admin/FormSection';
import { ImagePicker, type MediaOption } from '@/components/admin/ImagePicker';
import { RowsField } from '@/components/admin/RowsField';
import { TextField } from '@/components/admin/content/fields';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { fieldId } from '@/lib/admin/field-ids';
import {
  SETTINGS_LIMITS,
  type SettingsFormState,
  type SettingsFormValues,
} from '@/lib/admin/settings-form';
import { PAGE_VIDEO_KEYS, SOCIAL_NAMES } from '@/lib/site-settings';

export type SettingsFormProps = {
  version: number;
  initial: SettingsFormValues;
  media: MediaOption[];
};

/** Every site-wide setting on one screen, saved together with the stored version. */
export function SettingsForm({ version, initial, media }: SettingsFormProps) {
  const l = getDictionary('en').admin.settings;
  const formCopy = getDictionary('en').admin.form;
  const f = l.fields;
  const [state, action, pending] = useActionState<SettingsFormState, FormData>(saveSettings, {
    status: 'idle',
  });
  const values = state.status === 'invalid' ? state.values : initial;
  const errors = state.status === 'invalid' ? state.fieldErrors : {};
  const err = (p: string) => errors[p];

  const labels: Record<string, string> = {
    siteName: f.siteName,
    tagline: f.tagline,
    'logo.alt': f.logo,
    'defaultSeo.title': f.seoTitle,
    'defaultSeo.description': f.seoDescription,
    'contact.email': f.email,
    'contact.phone': f.phone,
    'contact.whatsapp': f.whatsapp,
    'contact.address': f.address,
    'contact.hours': f.hours,
    footerAbout: f.footerAbout,
    footerLinks: f.footerLinks,
    emergencyNumbers: l.sections.emergency.title,
    regions: l.sections.regions.title,
    notice: f.notice,
    ...Object.fromEntries(SOCIAL_NAMES.map((n) => [`social.${n}`, f.social[n]])),
    ...Object.fromEntries(
      PAGE_VIDEO_KEYS.flatMap((k) => [
        [`pageVideos.${k}.url`, f.videoUrl(f.videoPages[k])],
        [`pageVideos.${k}.title`, f.videoTitle(f.videoPages[k])],
      ]),
    ),
  };
  const labelFor = (path: string) => {
    if (labels[path]) return labels[path];
    const row = /^(footerLinks|emergencyNumbers|regions)\.(\d+)\./.exec(path);
    if (!row?.[1] || !row[2]) return undefined;
    const n = Number(row[2]) + 1;
    return row[1] === 'footerLinks'
      ? f.link(n)
      : row[1] === 'emergencyNumbers'
        ? f.emergencyRow(n)
        : f.region(n);
  };
  const errorCount = Object.keys(errors).length;

  return (
    <form
      key={state.status === 'invalid' ? `invalid-${state.at}` : `v-${version}`}
      action={action}
      noValidate
      className="flex flex-col gap-8"
    >
      <input type="hidden" name="version" value={version} />
      {errorCount > 0 ? (
        <ErrorSummary
          title={formCopy.summaryTitle(errorCount)}
          errors={errors}
          labels={labelFor}
          focusKey={state}
        />
      ) : null}

      <FormSection title={l.sections.site.title} description={l.sections.site.description}>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            path="siteName"
            label={f.siteName}
            defaultValue={values.siteName}
            maxLength={60}
            error={err('siteName')}
          />
          <TextField
            path="tagline"
            label={f.tagline}
            defaultValue={values.tagline}
            maxLength={120}
            isOptional
            error={err('tagline')}
          />
        </div>
        <ImagePicker
          name="logo"
          label={f.logo}
          value={values.logo}
          options={media}
          altError={err('logo.alt')}
        />
        <TextField
          path="defaultSeo.title"
          label={f.seoTitle}
          defaultValue={values.seoTitle}
          maxLength={60}
          error={err('defaultSeo.title')}
        />
        <CountedInput
          id={fieldId('defaultSeo.description')}
          name="defaultSeo.description"
          label={f.seoDescription}
          hint={f.seoDescriptionHint}
          defaultValue={values.seoDescription}
          maxLength={160}
          isMultiline
          error={err('defaultSeo.description')}
        />
      </FormSection>

      <FormSection title={l.sections.contact.title} description={l.sections.contact.description}>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            path="contact.email"
            label={f.email}
            type="email"
            inputMode="email"
            defaultValue={values.contact.email}
            maxLength={254}
            isOptional
            error={err('contact.email')}
          />
          <TextField
            path="contact.phone"
            label={f.phone}
            type="tel"
            inputMode="tel"
            hint={f.phoneHint}
            defaultValue={values.contact.phone}
            maxLength={24}
            isOptional
            error={err('contact.phone')}
          />
          <TextField
            path="contact.whatsapp"
            label={f.whatsapp}
            type="tel"
            inputMode="tel"
            hint={f.phoneHint}
            defaultValue={values.contact.whatsapp}
            maxLength={24}
            isOptional
            error={err('contact.whatsapp')}
          />
          <TextField
            path="contact.hours"
            label={f.hours}
            defaultValue={values.contact.hours}
            maxLength={120}
            isOptional
            error={err('contact.hours')}
          />
        </div>
        <TextField
          path="contact.address"
          label={f.address}
          defaultValue={values.contact.address}
          maxLength={200}
          isOptional
          error={err('contact.address')}
        />
      </FormSection>

      <FormSection title={l.sections.social.title} description={l.sections.social.description}>
        <div className="grid gap-5 sm:grid-cols-2">
          {SOCIAL_NAMES.map((n) => (
            <TextField
              key={n}
              path={`social.${n}`}
              label={f.social[n]}
              type="url"
              inputMode="url"
              defaultValue={values.social[n]}
              maxLength={500}
              isOptional
              error={err(`social.${n}`)}
            />
          ))}
        </div>
      </FormSection>

      <FormSection title={l.sections.footer.title} description={l.sections.footer.description}>
        <CountedInput
          id={fieldId('footerAbout')}
          name="footerAbout"
          label={f.footerAbout}
          defaultValue={values.footerAbout}
          maxLength={300}
          isMultiline
          error={err('footerAbout')}
        />
        <RowsField
          prefix="footerLinks"
          label={f.footerLinks}
          hint={f.footerLinksHint}
          error={err('footerLinks')}
          columns={[
            { key: 'label', label: f.linkLabel, maxLength: 30 },
            { key: 'href', label: f.linkHref, maxLength: 500, inputMode: 'url' },
          ]}
          defaultRows={values.footerLinks}
          max={SETTINGS_LIMITS.footerLinks}
          addLabel={f.addLink}
          rowLabel={f.link}
          removeLabel={f.removeLink}
          errorFor={err}
        />
      </FormSection>

      <FormSection
        title={l.sections.emergency.title}
        description={l.sections.emergency.description}
      >
        <RowsField
          prefix="emergencyNumbers"
          label={l.sections.emergency.title}
          error={err('emergencyNumbers')}
          columns={[
            { key: 'label', label: f.numberLabel, maxLength: 40 },
            { key: 'number', label: f.number, maxLength: 15, type: 'tel', inputMode: 'numeric' },
          ]}
          defaultRows={values.emergencyNumbers}
          max={SETTINGS_LIMITS.emergencyNumbers}
          addLabel={f.addNumber}
          rowLabel={f.emergencyRow}
          removeLabel={f.removeNumber}
          errorFor={err}
        />
      </FormSection>

      <FormSection title={l.sections.regions.title} description={l.sections.regions.description}>
        <RowsField
          prefix="regions"
          label={l.sections.regions.title}
          error={err('regions')}
          columns={[
            { key: 'name', label: f.regionName, maxLength: 60 },
            { key: 'slug', label: f.regionSlug, maxLength: 60 },
            { key: 'summary', label: f.regionSummary, maxLength: 300 },
          ]}
          hiddenKeys={['id']}
          defaultRows={values.regions}
          max={SETTINGS_LIMITS.regions}
          addLabel={f.addRegion}
          rowLabel={f.region}
          removeLabel={f.removeRegion}
          errorFor={err}
        />
      </FormSection>

      <FormSection title={l.sections.videos.title} description={l.sections.videos.description}>
        {PAGE_VIDEO_KEYS.map((k) => (
          <div key={k} className="grid gap-5 sm:grid-cols-2">
            <TextField
              path={`pageVideos.${k}.url`}
              label={f.videoUrl(f.videoPages[k])}
              type="url"
              inputMode="url"
              hint={f.videoUrlHint}
              defaultValue={values.pageVideos[k].url}
              maxLength={500}
              isOptional
              error={err(`pageVideos.${k}.url`)}
            />
            <TextField
              path={`pageVideos.${k}.title`}
              label={f.videoTitle(f.videoPages[k])}
              defaultValue={values.pageVideos[k].title}
              maxLength={80}
              isOptional
              error={err(`pageVideos.${k}.title`)}
            />
          </div>
        ))}
      </FormSection>

      <FormSection title={l.sections.notice.title} description={l.sections.notice.description}>
        <TextField
          path="notice"
          label={f.notice}
          defaultValue={values.notice}
          maxLength={200}
          isOptional
          error={err('notice')}
        />
      </FormSection>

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
