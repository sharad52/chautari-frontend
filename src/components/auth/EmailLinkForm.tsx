'use client';

import { TextInput } from '@astryxdesign/core/TextInput';
import { useActionState, useState } from 'react';
import { forgotPasswordAction, resendVerificationAction } from '@/app/(site)/(auth)/actions';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { idleState } from '@/lib/auth-forms';
import { answerKey, FormAlert, retryAfterOf } from './FormAlert';
import { fieldStatus } from './formState';
import { useCountdown } from './useCountdown';

const ACTIONS = { forgot: forgotPasswordAction, resend: resendVerificationAction };

/** One email field that asks for a link. The answer is the same whether or not the email has an account. */
export function EmailLinkForm({ kind }: { kind: 'forgot' | 'resend' }) {
  const t = getDictionary('en').auth;
  const [state, action, pending] = useActionState(ACTIONS[kind], idleState);
  const [email, setEmail] = useState('');
  const [seen, setSeen] = useState(0);
  const key = answerKey(state);
  if (key !== seen) {
    setSeen(key);
    if (state.status === 'error' && state.values?.email !== undefined) setEmail(state.values.email);
  }
  const waitLeft = useCountdown(retryAfterOf(state), key);
  const copy =
    kind === 'forgot' ? t.forgot : { submit: t.checkEmail.resend, sent: t.checkEmail.sent };

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <FormAlert state={state} waitLeft={waitLeft} sentMessage={copy.sent} />
      <TextInput
        id={`${kind}-email`}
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
      <Button
        type="submit"
        size="lg"
        variant={kind === 'forgot' ? 'primary' : 'secondary'}
        label={pending ? t.working : copy.submit}
        isLoading={pending}
        isDisabled={waitLeft > 0}
      />
    </form>
  );
}
