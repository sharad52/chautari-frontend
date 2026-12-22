'use client';

import { TextInput } from '@astryxdesign/core/TextInput';
import { useActionState, useState } from 'react';
import { adminLoginAction } from '@/app/admin/actions';
import { answerKey, FormAlert, retryAfterOf } from '@/components/auth/FormAlert';
import { fieldStatus } from '@/components/auth/formState';
import { useCountdown } from '@/components/auth/useCountdown';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { idleState } from '@/lib/auth-forms';

/**
 * Email and password. A correct password only opens the code step. The
 * CAPTCHA slot shows when the backend asks for it; the backend checks it.
 */
export function AdminLoginForm({ returnTo }: { returnTo: string }) {
  const t = getDictionary('en').admin;
  const [state, action, pending] = useActionState(adminLoginAction, idleState);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [seen, setSeen] = useState(0);
  const key = answerKey(state);
  if (key !== seen) {
    setSeen(key);
    setPassword('');
    if (state.status === 'error' && state.values?.email !== undefined) setEmail(state.values.email);
  }
  const waitLeft = useCountdown(retryAfterOf(state), key);
  const captcha = state.status === 'error' && state.captchaRequired === true;

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <FormAlert state={state} waitLeft={waitLeft} messages={t.errors} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <TextInput
        id="admin-email"
        htmlName="email"
        type="email"
        size="lg"
        autoComplete="username"
        autoCapitalize="none"
        hasSpellCheck={false}
        label={t.login.email}
        value={email}
        onChange={setEmail}
        status={fieldStatus(state, 'email', t.login.fieldErrors.email)}
      />
      <TextInput
        id="admin-password"
        htmlName="password"
        type="password"
        size="lg"
        autoComplete="current-password"
        label={t.login.password}
        value={password}
        onChange={setPassword}
        status={fieldStatus(state, 'password', t.login.fieldErrors.password)}
      />
      {captcha ? (
        <div
          data-captcha-slot
          className="flex gap-3 rounded-card border border-stone-300 bg-stone-100 p-4 text-stone-900"
        >
          <Icon name="shield" className="mt-0.5 size-5 shrink-0 text-pipal-700" />
          <div>
            <p className="font-semibold">{t.login.captchaTitle}</p>
            <p className="mt-1 text-sm text-stone-700">{t.login.captchaBody}</p>
            {/* A CAPTCHA provider's widget mounts here and fills this field. */}
            <input type="hidden" name="captchaToken" value="" />
          </div>
        </div>
      ) : null}
      <Button
        type="submit"
        size="lg"
        label={pending ? getDictionary('en').auth.working : t.login.submit}
        isLoading={pending}
        isDisabled={waitLeft > 0}
      />
      <p className="text-sm text-stone-700">{t.login.noAccess}</p>
    </form>
  );
}
