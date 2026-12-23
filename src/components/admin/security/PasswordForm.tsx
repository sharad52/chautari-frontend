'use client';

import { TextInput } from '@astryxdesign/core/TextInput';
import { useActionState, useState } from 'react';
import { changePasswordAction } from '@/app/admin/(panel)/security/actions';
import { StepAlert } from '@/components/booking/flow/StepAlert';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { idleSecurity, type SecurityActionState } from '@/lib/admin/security-state';

type Field = 'currentPassword' | 'newPassword' | 'confirmPassword';

const fieldError = (state: SecurityActionState, field: Field) => {
  const message = state.status === 'error' ? state.fields?.[field] : undefined;
  return message ? { type: 'error' as const, message } : undefined;
};

/** Change password. The fields empty after every answer: passwords are never kept. */
export function PasswordForm() {
  const t = getDictionary('en').admin.security.password;
  const [state, action, pending] = useActionState(changePasswordAction, idleSecurity);
  const [values, setValues] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [seen, setSeen] = useState(0);
  const answerAt = state.status === 'idle' ? 0 : state.at;
  if (answerAt !== seen) {
    setSeen(answerAt);
    setValues({ currentPassword: '', newPassword: '', confirmPassword: '' });
  }
  const set = (field: Field) => (v: string) => setValues((old) => ({ ...old, [field]: v }));

  return (
    <form action={action} noValidate className="flex max-w-md flex-col gap-5">
      {state.status === 'error' ? <StepAlert message={state.message} focusKey={state.at} /> : null}
      {state.status === 'saved' ? (
        <StepAlert message={state.message} tone="info" focusKey={state.at} />
      ) : null}
      <TextInput
        id="security-current"
        htmlName="currentPassword"
        type="password"
        size="lg"
        autoComplete="current-password"
        label={t.current}
        value={values.currentPassword}
        onChange={set('currentPassword')}
        status={fieldError(state, 'currentPassword')}
      />
      <TextInput
        id="security-new"
        htmlName="newPassword"
        type="password"
        size="lg"
        autoComplete="new-password"
        label={t.new}
        description={t.newHint}
        value={values.newPassword}
        onChange={set('newPassword')}
        status={fieldError(state, 'newPassword')}
      />
      <TextInput
        id="security-confirm"
        htmlName="confirmPassword"
        type="password"
        size="lg"
        autoComplete="new-password"
        label={t.confirm}
        value={values.confirmPassword}
        onChange={set('confirmPassword')}
        status={fieldError(state, 'confirmPassword')}
      />
      <div>
        <Button type="submit" label={t.submit} isLoading={pending} />
      </div>
    </form>
  );
}
