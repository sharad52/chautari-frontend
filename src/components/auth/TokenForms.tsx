'use client';

import { TextInput } from '@astryxdesign/core/TextInput';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { resetPasswordAction, verifyEmailAction } from '@/app/(site)/(auth)/actions';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { idleState, type FormState } from '@/lib/auth-forms';
import { answerKey, FormAlert, retryAfterOf } from './FormAlert';
import { fieldStatus } from './formState';
import { linkClass } from './LoginForm';
import { useCountdown } from './useCountdown';
import { useHashToken } from './useHashToken';

function MissingLink({ message, href, label }: { message: string; href: string; label: string }) {
  return (
    <div className="flex flex-col gap-4">
      <p role="alert" className="font-semibold text-brick-700">
        {message}
      </p>
      <p>
        <Link href={href} className={linkClass}>
          {label}
        </Link>
      </p>
    </div>
  );
}

function Waiting() {
  const t = getDictionary('en').auth;
  return (
    <p className="text-stone-700" aria-busy="true">
      {t.working}
    </p>
  );
}

const expired = (state: FormState) => state.status === 'error' && state.code === 'expired_link';

/** Confirms an email address. Needs a button press, so link scanners in mail apps cannot use the link. */
export function VerifyEmailForm() {
  const t = getDictionary('en').auth;
  const token = useHashToken();
  const [state, action, pending] = useActionState(verifyEmailAction, idleState);
  const waitLeft = useCountdown(retryAfterOf(state), answerKey(state));

  if (token === undefined) return <Waiting />;
  if (token === null) {
    return (
      <MissingLink message={t.verify.missing} href="/signup/check-email" label={t.verify.newLink} />
    );
  }
  return (
    <form action={action} className="flex flex-col gap-5">
      <FormAlert state={state} waitLeft={waitLeft} />
      {expired(state) ? (
        <p>
          <Link href="/signup/check-email" className={linkClass}>
            {t.verify.newLink}
          </Link>
        </p>
      ) : null}
      <input type="hidden" name="token" value={token} />
      <Button
        type="submit"
        size="lg"
        label={pending ? t.working : t.verify.submit}
        isLoading={pending}
        isDisabled={waitLeft > 0}
      />
    </form>
  );
}

export function ResetPasswordForm() {
  const t = getDictionary('en').auth;
  const token = useHashToken();
  const [state, action, pending] = useActionState(resetPasswordAction, idleState);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [seen, setSeen] = useState(0);
  const key = answerKey(state);
  if (key !== seen) {
    setSeen(key);
    setPassword('');
    setConfirm('');
  }
  const waitLeft = useCountdown(retryAfterOf(state), key);

  if (token === undefined) return <Waiting />;
  if (token === null) {
    return (
      <MissingLink message={t.reset.missing} href="/forgot-password" label={t.reset.newLink} />
    );
  }
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <FormAlert state={state} waitLeft={waitLeft} />
      {expired(state) ? (
        <p>
          <Link href="/forgot-password" className={linkClass}>
            {t.reset.newLink}
          </Link>
        </p>
      ) : null}
      <input type="hidden" name="token" value={token} />
      <TextInput
        id="reset-password"
        htmlName="password"
        type="password"
        size="lg"
        autoComplete="new-password"
        label={t.fields.newPassword}
        description={t.fields.passwordHint}
        value={password}
        onChange={setPassword}
        status={fieldStatus(state, 'newPassword', t.fieldErrors.newPassword)}
      />
      <TextInput
        id="reset-confirm"
        htmlName="confirmPassword"
        type="password"
        size="lg"
        autoComplete="new-password"
        label={t.fields.confirmPassword}
        value={confirm}
        onChange={setConfirm}
        status={fieldStatus(state, 'confirmPassword', t.fieldErrors.confirmPassword)}
      />
      <Button
        type="submit"
        size="lg"
        label={pending ? t.working : t.reset.submit}
        isLoading={pending}
        isDisabled={waitLeft > 0}
      />
    </form>
  );
}
