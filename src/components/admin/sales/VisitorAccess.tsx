'use client';

import { useActionState, useRef, useState } from 'react';
import { setVisitorStatusAction } from '@/app/admin/(panel)/visitors/actions';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { ReauthDialog } from '@/components/admin/ReauthDialog';
import { StepAlert } from '@/components/booking/flow/StepAlert';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { idleSales } from '@/lib/admin/sales-state';

export type VisitorAccessProps = {
  id: string;
  name: string;
  status: 'active' | 'disabled';
};

/** Disable (asks, then needs the password again) or enable a visitor account. */
export function VisitorAccess({ id, name, status }: VisitorAccessProps) {
  const t = getDictionary('en').admin.visitors.access;
  const [state, action, pending] = useActionState(setVisitorStatusAction, idleSales);
  const [asking, setAsking] = useState(false);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [seen, setSeen] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const answerAt = state.status === 'idle' ? 0 : state.at;
  if (answerAt !== seen) {
    setSeen(answerAt);
    if (state.status === 'reauth') setReauthOpen(true);
  }
  const disabling = status === 'active';
  const label = disabling ? t.disable : t.enable;

  // The dialogs sit outside the form: the re-auth dialog has a form of its own.
  return (
    <>
      <form ref={form} action={action} className="flex flex-col gap-4">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="action" value={disabling ? 'disable' : 'enable'} />
        {state.status === 'error' ? (
          <StepAlert message={state.message} focusKey={state.at} />
        ) : null}
        {state.status === 'saved' ? (
          <StepAlert message={state.message} tone="info" focusKey={state.at} />
        ) : null}
        <div>
          <Button
            type="button"
            variant="secondary"
            label={label}
            isDisabled={pending}
            onClick={() => setAsking(true)}
          />
        </div>
      </form>
      <ConfirmDialog
        isOpen={asking}
        onOpenChange={setAsking}
        title={disabling ? t.disableTitle(name) : t.enableTitle(name)}
        body={disabling ? t.disableBody : t.enableBody}
        confirmLabel={label}
        tone={disabling ? 'danger' : 'default'}
        isPending={pending}
        onConfirm={() => {
          setAsking(false);
          form.current?.requestSubmit();
        }}
      />
      <ReauthDialog
        isOpen={reauthOpen}
        onOpenChange={setReauthOpen}
        onConfirmed={() => {
          setReauthOpen(false);
          form.current?.requestSubmit();
        }}
      />
    </>
  );
}
