'use client';

import { useActionState, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { ReauthDialog } from '@/components/admin/ReauthDialog';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { useHydrated } from '@/components/admin/useHydrated';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import type { ContentCopy } from '@/i18n/en';
import { formatTimestamp } from '@/lib/dates';
import type { ContentStatus } from '@/lib/schemas';
import type { ContentStatusState, StatusChangeAction } from '@/lib/admin/content-state';

export type PublishPanelProps = {
  id: string;
  version: number;
  status: ContentStatus;
  updatedAt: string;
  isDeletable: boolean;
  /** Unsaved edits: status changes wait until they are saved. */
  isDirty: boolean;
  /** The module's publish, unpublish and archive action. */
  statusAction: StatusChangeAction;
  /** The module's delete action. */
  deleteAction: StatusChangeAction;
  copy: Pick<ContentCopy, 'status' | 'actions'>;
};

type Confirm = 'unpublish' | 'archive' | 'delete' | null;
const idle: ContentStatusState = { status: 'idle' };

/**
 * Who can see this item, and the buttons that change it. Publish is
 * one click; unpublish, archive and delete ask first, and delete asks for the
 * password or code again. Every change sends the version on screen.
 */
export function PublishPanel({
  id,
  version,
  status,
  updatedAt,
  isDeletable,
  isDirty,
  statusAction: changeStatus,
  deleteAction: remove,
  copy,
}: PublishPanelProps) {
  const a = copy.actions;
  const [statusState, statusAction, statusPending] = useActionState(changeStatus, idle);
  const [deleteState, deleteAction, deletePending] = useActionState(remove, idle);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [reauthOpen, setReauthOpen] = useState(false);
  const statusForm = useRef<HTMLFormElement>(null);
  const actionInput = useRef<HTMLInputElement>(null);
  const deleteForm = useRef<HTMLFormElement>(null);
  const hydrated = useHydrated();
  const isBusy = statusPending || deletePending || !hydrated;

  // The backend asked for the password again: ask, then try once more.
  const reauthAt = deleteState.status === 'reauth' ? deleteState.at : 0;
  const [seenReauthAt, setSeenReauthAt] = useState(0);
  if (reauthAt !== seenReauthAt) {
    setSeenReauthAt(reauthAt);
    if (reauthAt) setReauthOpen(true);
  }

  function onReauthed() {
    setReauthOpen(false);
    deleteForm.current?.requestSubmit();
  }

  function run(action: 'publish' | 'unpublish' | 'archive') {
    if (actionInput.current) actionInput.current.value = action;
    statusForm.current?.requestSubmit();
  }

  const errorMessage =
    statusState.status === 'error'
      ? statusState.message
      : deleteState.status === 'error'
        ? deleteState.message
        : null;

  const dialog = (kind: 'unpublish' | 'archive' | 'delete') =>
    ({
      unpublish: { title: a.unpublishTitle, body: a.unpublishBody, confirmLabel: a.unpublish },
      archive: { title: a.archiveTitle, body: a.archiveBody, confirmLabel: a.archive },
      delete: { title: a.deleteTitle, body: a.deleteBody, confirmLabel: a.delete },
    })[kind];

  return (
    <section
      aria-labelledby="publish-title"
      className="rounded-card border border-stone-200 bg-stone-25 p-card shadow-soft"
    >
      <h2 id="publish-title" className="font-display text-xl font-semibold text-stone-900">
        {a.publish}
      </h2>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <StatusBadge status={status} />
        <p className="text-stone-900">{copy.status[status]}</p>
      </div>
      <p className="mt-1 text-sm text-stone-700">
        {copy.status.lastChanged(formatTimestamp(updatedAt))}
      </p>

      {errorMessage ? (
        <p
          role="alert"
          className="mt-4 flex gap-2 rounded-control bg-brick-100 px-3 py-2 font-semibold text-brick-700"
        >
          <Icon name="info" className="mt-0.5 size-5 shrink-0" />
          {errorMessage}
        </p>
      ) : null}
      {isDirty ? (
        <p
          id="publish-save-first"
          className="mt-4 rounded-control bg-marigold-100 px-3 py-2 text-sm text-stone-900"
        >
          {a.saveFirst}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        {status !== 'published' ? (
          <Button
            label={a.publish}
            icon={<Icon name="check" className="size-5" />}
            isDisabled={isDirty || isBusy}
            isLoading={statusPending}
            onClick={() => run('publish')}
          />
        ) : (
          <Button
            variant="secondary"
            label={a.unpublish}
            isDisabled={isDirty || isBusy}
            onClick={() => setConfirm('unpublish')}
          />
        )}
        {status !== 'archived' ? (
          <Button
            variant="secondary"
            label={a.archive}
            icon={<Icon name="archive" className="size-5" />}
            isDisabled={isDirty || isBusy}
            onClick={() => setConfirm('archive')}
          />
        ) : null}
        {isDeletable ? (
          <Button
            variant="ghost"
            label={a.delete}
            icon={<Icon name="trash" className="size-5" />}
            isDisabled={isBusy}
            onClick={() => setConfirm('delete')}
          />
        ) : null}
      </div>
      {!isDeletable ? <p className="mt-3 text-sm text-stone-700">{a.deleteNotAllowed}</p> : null}

      <form ref={statusForm} action={statusAction} hidden>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="version" value={version} />
        <input ref={actionInput} type="hidden" name="action" defaultValue="publish" />
      </form>
      <form ref={deleteForm} action={deleteAction} hidden>
        <input type="hidden" name="id" value={id} />
      </form>

      {confirm ? (
        <ConfirmDialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setConfirm(null);
          }}
          {...dialog(confirm)}
          tone={confirm === 'delete' ? 'danger' : 'default'}
          isPending={isBusy}
          onConfirm={() => {
            const kind = confirm;
            setConfirm(null);
            if (kind === 'delete') setReauthOpen(true);
            else if (kind) run(kind);
          }}
        />
      ) : null}
      <ReauthDialog isOpen={reauthOpen} onOpenChange={setReauthOpen} onConfirmed={onReauthed} />
    </section>
  );
}
