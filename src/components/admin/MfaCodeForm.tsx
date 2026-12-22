'use client';

import { TextInput } from '@astryxdesign/core/TextInput';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { adminVerifyAction } from '@/app/admin/actions';
import { answerKey, FormAlert, retryAfterOf } from '@/components/auth/FormAlert';
import { fieldStatus } from '@/components/auth/formState';
import { linkClass } from '@/components/auth/LoginForm';
import { useCountdown } from '@/components/auth/useCountdown';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { idleState } from '@/lib/auth-forms';

export type MfaCodeFormProps = {
  method: 'app' | 'recovery';
  returnTo: string;
  /** Link to the other method; a plain link so it works without JavaScript. */
  switchHref: string;
};

/** The second step: a code from the app (pasting "123 456" works) or a recovery code. */
export function MfaCodeForm({ method, returnTo, switchHref }: MfaCodeFormProps) {
  const t = getDictionary('en').admin;
  const [state, action, pending] = useActionState(adminVerifyAction, idleState);
  const [value, setValue] = useState('');
  const [seen, setSeen] = useState(0);
  const key = answerKey(state);
  if (key !== seen) {
    setSeen(key);
    setValue('');
  }
  const waitLeft = useCountdown(retryAfterOf(state), key);
  const recovery = method === 'recovery';

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <FormAlert state={state} waitLeft={waitLeft} messages={t.errors} />
      <input type="hidden" name="returnTo" value={returnTo} />
      {recovery ? (
        <TextInput
          id="admin-recovery"
          htmlName="recoveryCode"
          size="lg"
          autoComplete="off"
          autoCapitalize="characters"
          hasSpellCheck={false}
          hasAutoFocus
          label={t.verify.recovery}
          description={t.verify.recoveryHint}
          value={value}
          onChange={setValue}
          status={fieldStatus(state, 'recoveryCode', t.verify.fieldErrors.recoveryCode)}
        />
      ) : (
        <TextInput
          id="admin-code"
          htmlName="code"
          size="lg"
          inputMode="numeric"
          autoComplete="one-time-code"
          enterKeyHint="go"
          hasAutoFocus
          label={t.verify.code}
          description={t.verify.codeHint}
          value={value}
          onChange={setValue}
          status={fieldStatus(state, 'code', t.verify.fieldErrors.code)}
        />
      )}
      <Button
        type="submit"
        size="lg"
        label={pending ? getDictionary('en').auth.working : t.verify.submit}
        isLoading={pending}
        isDisabled={waitLeft > 0}
      />
      <p>
        <Link href={switchHref} className={linkClass}>
          {recovery ? t.verify.useApp : t.verify.useRecovery}
        </Link>
      </p>
      <p className="text-sm">
        <Link href="/admin/login" className={linkClass}>
          {t.verify.startAgain}
        </Link>
      </p>
    </form>
  );
}
