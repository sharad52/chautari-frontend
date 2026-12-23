'use client';

import { useActionState, useRef, useState } from 'react';
import { deleteMedia, saveMedia } from '@/app/admin/(panel)/media/actions';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { CountedInput } from '@/components/admin/CountedInput';
import { FormSection } from '@/components/admin/FormSection';
import { ReauthDialog } from '@/components/admin/ReauthDialog';
import { TextField } from '@/components/admin/content/fields';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import type { ContentStatusState } from '@/lib/admin/content-state';
import { fieldId } from '@/lib/admin/field-ids';
import type { MediaFormState, MediaFormValues } from '@/lib/admin/media-form';

export type MediaDetailFormProps = {
  id: string;
  version: number;
  filename: string;
  initial: MediaFormValues;
  usedCount: number;
};

/** Description and credit, saved together; delete only when the image is used nowhere. */
export function MediaDetailForm({
  id,
  version,
  filename,
  initial,
  usedCount,
}: MediaDetailFormProps) {
  const l = getDictionary('en').admin.media;
  const f = l.fields;
  const [state, action, pending] = useActionState<MediaFormState, FormData>(saveMedia, {
    status: 'idle',
  });
  const values = state.status === 'invalid' ? state.values : initial;
  const err = (p: string) => (state.status === 'invalid' ? state.fieldErrors[p] : undefined);

  return (
    <>
      <form
        key={state.status === 'invalid' ? `invalid-${state.at}` : `v-${version}`}
        action={action}
        className="flex flex-col gap-8"
      >
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="version" value={version} />
        <FormSection
          title={l.sections.describe.title}
          description={l.sections.describe.description}
        >
          <CountedInput
            id={fieldId('defaultAlt')}
            name="defaultAlt"
            label={f.defaultAlt}
            hint={f.defaultAltHint}
            error={err('defaultAlt')}
            defaultValue={values.defaultAlt}
            maxLength={200}
          />
        </FormSection>
        <FormSection title={l.sections.credit.title} description={l.sections.credit.description}>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              path="credit.author"
              label={f.author}
              defaultValue={values.author}
              maxLength={100}
              isOptional
              error={err('credit.author')}
            />
            <TextField
              path="credit.license"
              label={f.license}
              hint={f.licenseHint}
              defaultValue={values.license}
              maxLength={60}
              isOptional
              error={err('credit.license')}
            />
          </div>
          <TextField
            path="credit.licenseUrl"
            label={f.licenseUrl}
            hint={f.urlHint}
            defaultValue={values.licenseUrl}
            maxLength={500}
            type="url"
            inputMode="url"
            isOptional
            error={err('credit.licenseUrl')}
          />
          <TextField
            path="credit.sourceUrl"
            label={f.sourceUrl}
            hint={f.urlHint}
            defaultValue={values.sourceUrl}
            maxLength={500}
            type="url"
            inputMode="url"
            isOptional
            error={err('credit.sourceUrl')}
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
      <DeletePanel id={id} filename={filename} usedCount={usedCount} />
    </>
  );
}

function DeletePanel({
  id,
  filename,
  usedCount,
}: {
  id: string;
  filename: string;
  usedCount: number;
}) {
  const l = getDictionary('en').admin.media;
  const [state, action, pending] = useActionState<ContentStatusState, FormData>(deleteMedia, {
    status: 'idle',
  });
  const [confirm, setConfirm] = useState(false);
  const [reauth, setReauth] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  return (
    <FormSection title={l.sections.delete.title} description={l.sections.delete.description}>
      {usedCount > 0 ? (
        <p className="text-stone-700">{l.deleteBlocked(usedCount)}</p>
      ) : (
        <Button
          variant="secondary"
          label={l.delete}
          icon={<Icon name="trash" className="size-5" />}
          isLoading={pending}
          className="w-fit"
          onClick={() => setConfirm(true)}
        />
      )}
      {state.status === 'error' ? (
        <p role="alert" className="font-semibold text-brick-700">
          {state.message}
        </p>
      ) : null}
      <form ref={form} action={action} hidden>
        <input type="hidden" name="id" value={id} />
      </form>
      <ConfirmDialog
        isOpen={confirm}
        onOpenChange={setConfirm}
        title={l.deleteTitle}
        body={l.deleteBody(filename)}
        confirmLabel={l.delete}
        tone="danger"
        onConfirm={() => {
          setConfirm(false);
          setReauth(true);
        }}
      />
      <ReauthDialog
        isOpen={reauth}
        onOpenChange={setReauth}
        onConfirmed={() => {
          setReauth(false);
          form.current?.requestSubmit();
        }}
      />
    </FormSection>
  );
}
