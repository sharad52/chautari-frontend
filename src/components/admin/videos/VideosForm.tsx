'use client';

import { useActionState } from 'react';
import { saveVideos } from '@/app/admin/(panel)/videos/actions';
import { ErrorSummary } from '@/components/admin/ErrorSummary';
import { FormSection } from '@/components/admin/FormSection';
import { TextField } from '@/components/admin/content/fields';
import { Button } from '@/components/ui/Button';
import { VideoButton } from '@/components/ui/VideoButton';
import { getDictionary } from '@/i18n';
import type { VideosFormState, VideosFormValues } from '@/lib/admin/videos-form';
import { PAGE_VIDEO_KEYS, type PageVideoKey } from '@/lib/site-settings';
import { youtubeIdFrom } from '@/lib/youtube';

export type VideosFormProps = { version: number; initial: VideosFormValues };

const PATHS: Record<PageVideoKey, string> = {
  destinations: '/destinations',
  packages: '/packages',
  whenToGo: '/when-to-go',
  guides: '/guides',
  contact: '/contact',
};

/** One link and title per menu page, saved together with the stored settings version. */
export function VideosForm({ version, initial }: VideosFormProps) {
  const l = getDictionary('en').admin.videos;
  const formCopy = getDictionary('en').admin.form;
  const [state, action, pending] = useActionState<VideosFormState, FormData>(saveVideos, {
    status: 'idle',
  });
  const values = state.status === 'invalid' ? state.values : initial;
  const errors = state.status === 'invalid' ? state.fieldErrors : {};
  const labelFor = (path: string) => {
    const [key, field] = path.split('.') as [PageVideoKey, string];
    const page = l.pages[key];
    if (!page) return undefined;
    return `${page}: ${field === 'url' ? l.url : l.videoTitle}`;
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

      {PAGE_VIDEO_KEYS.map((k) => {
        const saved = initial[k];
        const savedId = youtubeIdFrom(saved.url);
        return (
          <FormSection key={k} title={l.pages[k]} description={l.pageHint(PATHS[k])}>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                path={`${k}.url`}
                label={l.url}
                type="url"
                inputMode="url"
                hint={l.urlHint}
                defaultValue={values[k].url}
                maxLength={500}
                isOptional
                error={errors[`${k}.url`]}
              />
              <TextField
                path={`${k}.title`}
                label={l.videoTitle}
                defaultValue={values[k].title}
                maxLength={80}
                isOptional
                error={errors[`${k}.title`]}
              />
            </div>
            {savedId ? <VideoButton video={{ id: savedId, title: saved.title }} /> : null}
          </FormSection>
        );
      })}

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
