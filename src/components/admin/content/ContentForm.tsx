'use client';

import { useActionState, useEffect, useRef, useState, type ReactNode } from 'react';
import { ErrorSummary } from '@/components/admin/ErrorSummary';
import { SaveBar } from '@/components/admin/SaveBar';
import { useHydrated } from '@/components/admin/useHydrated';
import { useUnsavedChanges } from '@/components/admin/useUnsavedChanges';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import type { ContentCopy } from '@/i18n/en';
import { inScreenOrder, type ContentFormState, type SaveAction } from '@/lib/admin/content-state';
import { ConflictBanner } from './ConflictBanner';
import { PublishPanel, type PublishPanelProps } from './PublishPanel';

export type ContentFormContext<V> = {
  /** What the fields start from: stored values, their version, or what the server echoed back. */
  values: V;
  err: (path: string) => string | undefined;
  fieldErrors: Record<string, string>;
  /** Call from fields that change without an input event (lists, pickers). */
  markEdited: () => void;
};

export type ContentFormProps<V> = {
  formId: string;
  /** Null for a new item. */
  id: string | null;
  version: number | null;
  initial: V;
  action: SaveAction<V>;
  copy: ContentCopy;
  /** Field paths in screen order, for the error summary. */
  fieldOrder: readonly string[];
  /** The label of the field at a path, for the error summary and the conflict banner. */
  labelFor: (path: string) => string | undefined;
  /** The path to label a changed values key with, when they differ. */
  conflictPath?: (key: string) => string;
  /** The stored item's status and actions; leave out for a new item. */
  publish?: Omit<PublishPanelProps, 'isDirty' | 'copy'>;
  children: (ctx: ContentFormContext<V>) => ReactNode;
};

/**
 * The frame every admin content form shares: error summary, general error,
 * publish panel, conflict banner, the form itself (disabled until hydrated),
 * the save bar and the unsaved-changes warning. The fields come from
 * `children` and are redrawn from the server's echo after every answer, so
 * what the owner typed is never lost.
 */
export function ContentForm<V>({
  formId,
  id,
  version,
  initial,
  action,
  copy,
  fieldOrder,
  labelFor,
  conflictPath = (k) => k,
  publish,
  children,
}: ContentFormProps<V>) {
  const idle: ContentFormState<V> = { status: 'idle' };
  const [state, formAction, pending] = useActionState(action, idle);
  const hydrated = useHydrated();
  const [base, setBase] = useState({ values: initial, version });
  const [dismissed, setDismissed] = useState<ContentFormState<V> | null>(null);
  const [edited, setEdited] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [versionToSend, setVersionToSend] = useState(version);
  const [seenState, setSeenState] = useState(state);
  const formRef = useRef<HTMLFormElement>(null);
  const submitAfterRender = useRef(false);

  if (state !== seenState) {
    setSeenState(state);
    setFormKey((k) => k + 1);
  }
  const active = state === dismissed ? idle : state;
  const values = active.status === 'idle' ? base.values : active.values;
  const fieldErrors =
    active.status === 'invalid' ? inScreenOrder(active.fieldErrors, fieldOrder) : {};
  const isDirty = edited || active.status !== 'idle';
  useUnsavedChanges(isDirty && !pending);
  const markEdited = () => setEdited(true);

  useEffect(() => {
    if (!submitAfterRender.current) return;
    submitAfterRender.current = false;
    formRef.current?.requestSubmit();
  });

  function reset(next: { values: V; version: number | null }) {
    setBase(next);
    setVersionToSend(next.version);
    setDismissed(state);
    setEdited(false);
    setFormKey((k) => k + 1);
  }

  const errorCount = Object.keys(fieldErrors).length;
  return (
    <div className="flex flex-col gap-6">
      {active.status === 'invalid' ? (
        <ErrorSummary
          title={copy.errors.summaryTitle(errorCount)}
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
      {publish ? <PublishPanel {...publish} copy={copy} isDirty={isDirty} /> : null}
      {active.status === 'conflict' ? (
        <ConflictBanner
          copy={copy.conflict}
          changed={active.changed.map((k) => labelFor(conflictPath(k)) ?? k)}
          onKeepMine={() => {
            setVersionToSend(active.theirsVersion);
            submitAfterRender.current = true;
          }}
          onLoadTheirs={() => {
            if (window.confirm(copy.conflict.loadTheirsConfirm)) {
              reset({ values: active.theirs, version: active.theirsVersion });
            }
          }}
        />
      ) : null}

      <form
        id={formId}
        ref={formRef}
        key={formKey}
        action={formAction}
        onInput={markEdited}
        noValidate
        className="flex flex-col"
      >
        {/* Admin forms need JavaScript: until it runs, nothing typed can be lost. */}
        <fieldset disabled={!hydrated} aria-busy={!hydrated} className="flex min-w-0 flex-col">
          {id ? <input type="hidden" name="id" value={id} /> : null}
          {versionToSend !== null ? (
            <input type="hidden" name="version" value={versionToSend} />
          ) : null}
          {children({ values, err: (p) => fieldErrors[p], fieldErrors, markEdited })}
          <div className="flex flex-wrap gap-3 border-t border-stone-200 pt-6">
            <Button
              type="submit"
              label={id ? copy.actions.save : copy.actions.create}
              isLoading={pending}
            />
          </div>
        </fieldset>

        <SaveBar
          formId={formId}
          isDirty={isDirty}
          state={pending ? 'saving' : active.status === 'idle' ? 'idle' : 'error'}
          errorMessage={
            active.status === 'conflict'
              ? copy.conflict.title
              : active.status === 'error'
                ? active.message
                : active.status === 'invalid'
                  ? copy.errors.summaryTitle(errorCount)
                  : undefined
          }
          onDiscard={() => reset({ values: initial, version })}
        />
      </form>
    </div>
  );
}
