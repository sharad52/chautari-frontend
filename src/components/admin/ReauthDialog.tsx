'use client';

import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useActionState, useEffect, useRef, useState } from 'react';
import { adminReauthAction } from '@/app/admin/actions';
import { answerKey, FormAlert, retryAfterOf } from '@/components/auth/FormAlert';
import { fieldStatus } from '@/components/auth/formState';
import { useCountdown } from '@/components/auth/useCountdown';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { idleState } from '@/lib/auth-forms';

export type ReauthDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Called once the server confirmed; the caller then retries its action. */
  onConfirmed: () => void;
  /** Only an authenticator code will do (moving to a new app): no password option. */
  isCodeOnly?: boolean;
};

/**
 * Asks for the password (or a TOTP code) again before a sensitive action.
 * Sensitive Server Actions answer `reauth_required` until the backend's
 * `reauthUntil` is fresh; this dialog only collects the proof.
 */
export function ReauthDialog({
  isOpen,
  onOpenChange,
  onConfirmed,
  isCodeOnly = false,
}: ReauthDialogProps) {
  const t = getDictionary('en').admin;
  const [chosen, setMethod] = useState<'password' | 'code'>('password');
  const method = isCodeOnly ? 'code' : chosen;
  const [state, action, pending] = useActionState(adminReauthAction, idleState);
  const [value, setValue] = useState('');
  const [seen, setSeen] = useState(0);
  const key = answerKey(state);
  if (key !== seen) {
    setSeen(key);
    setValue('');
  }
  const waitLeft = useCountdown(retryAfterOf(state), key);
  const confirmedAt = state.status === 'sent' ? state.at : 0;

  // Once per confirmation, even if the caller passes a new function each render.
  const handled = useRef(0);
  useEffect(() => {
    if (!confirmedAt || handled.current === confirmedAt) return;
    handled.current = confirmedAt;
    onConfirmed();
  }, [confirmedAt, onConfirmed]);

  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} purpose="form" width={440} padding={6}>
      <DialogHeader title={t.reauth.title} onOpenChange={onOpenChange} />
      <form action={action} noValidate className="mt-4 flex flex-col gap-5">
        <p className="text-stone-700">
          {method === 'password' ? t.reauth.lead : t.reauth.leadCode}
        </p>
        {state.status === 'error' ? (
          <FormAlert state={state} waitLeft={waitLeft} messages={t.errors} />
        ) : null}
        {method === 'password' ? (
          <TextInput
            key="password"
            id="reauth-password"
            htmlName="password"
            type="password"
            size="lg"
            autoComplete="current-password"
            hasAutoFocus
            label={t.reauth.password}
            value={value}
            onChange={setValue}
            status={fieldStatus(state, 'password', t.reauth.fieldErrors.password)}
          />
        ) : (
          <TextInput
            key="code"
            id="reauth-code"
            htmlName="code"
            size="lg"
            inputMode="numeric"
            autoComplete="one-time-code"
            hasAutoFocus
            label={t.reauth.code}
            value={value}
            onChange={setValue}
            status={fieldStatus(state, 'code', t.reauth.fieldErrors.code)}
          />
        )}
        <div className="flex flex-wrap gap-3">
          <Button
            type="submit"
            label={t.reauth.submit}
            isLoading={pending}
            isDisabled={waitLeft > 0}
          />
          <Button variant="secondary" label={t.reauth.cancel} onClick={() => onOpenChange(false)} />
        </div>
        {isCodeOnly ? null : (
          <Button
            variant="ghost"
            label={method === 'password' ? t.reauth.useCode : t.reauth.usePassword}
            onClick={() => {
              setMethod((m) => (m === 'password' ? 'code' : 'password'));
              setValue('');
            }}
          />
        )}
      </form>
    </Dialog>
  );
}
