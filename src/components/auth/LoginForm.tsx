'use client';

import { TextInput } from '@astryxdesign/core/TextInput';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { loginAction } from '@/app/(site)/(auth)/actions';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { idleState } from '@/lib/auth-forms';
import { answerKey, FormAlert, retryAfterOf } from './FormAlert';
import { fieldStatus } from './formState';
import { useCountdown } from './useCountdown';

const linkClass =
  'font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

/**
 * Email and password. After an error the email stays and the password is
 * cleared. `showStaffLink` (server flag SHOW_ADMIN_LOGIN_LINK) adds the
 * superadmin login link under the signup link.
 */
export function LoginForm({
  returnTo,
  showStaffLink = false,
}: {
  returnTo: string;
  showStaffLink?: boolean;
}) {
  const t = getDictionary('en').auth;
  const [state, action, pending] = useActionState(loginAction, idleState);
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

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <FormAlert state={state} waitLeft={waitLeft} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <TextInput
        id="login-email"
        htmlName="email"
        type="email"
        size="lg"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        hasSpellCheck={false}
        label={t.fields.email}
        value={email}
        onChange={setEmail}
        status={fieldStatus(state, 'email', t.fieldErrors.email)}
      />
      <TextInput
        id="login-password"
        htmlName="password"
        type="password"
        size="lg"
        autoComplete="current-password"
        label={t.fields.password}
        value={password}
        onChange={setPassword}
        status={fieldStatus(state, 'password', t.fieldErrors.password)}
      />
      <p>
        <Link href="/forgot-password" className={linkClass}>
          {t.login.forgot}
        </Link>
      </p>
      <Button
        type="submit"
        size="lg"
        label={pending ? t.working : t.login.submit}
        isLoading={pending}
        isDisabled={waitLeft > 0}
      />
      <p className="text-stone-700">
        {t.login.noAccount}{' '}
        <Link href="/signup" className={linkClass}>
          {t.login.createAccount}
        </Link>
      </p>
      {showStaffLink && (
        <p className="text-stone-700">
          {t.login.staffPrompt}{' '}
          <Link href="/admin/login" className={linkClass}>
            {t.login.staffLink}
          </Link>
        </p>
      )}
    </form>
  );
}

export { linkClass };
