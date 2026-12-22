'use client';

import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { TextInput } from '@astryxdesign/core/TextInput';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { signupAction } from '@/app/(site)/(auth)/actions';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { controlStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import { idleState, type KeptValues } from '@/lib/auth-forms';
import { answerKey, FormAlert, retryAfterOf } from './FormAlert';
import { fieldStatus } from './formState';
import { linkClass } from './LoginForm';
import { useCountdown } from './useCountdown';

export type SignupFormProps = { countries: Array<{ code: string; name: string }> };

const empty: Required<KeptValues> = { fullName: '', email: '', phone: '', country: '' };

export function SignupForm({ countries }: SignupFormProps) {
  const t = getDictionary('en').auth;
  const [state, action, pending] = useActionState(signupAction, idleState);
  const [values, setValues] = useState(empty);
  const [password, setPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [seen, setSeen] = useState(0);

  const key = answerKey(state);
  if (key !== seen) {
    setSeen(key);
    setPassword('');
    if (state.status === 'error' && state.values) setValues({ ...empty, ...state.values });
  }
  const waitLeft = useCountdown(retryAfterOf(state), key);
  const set = (name: keyof KeptValues) => (v: string) => setValues((p) => ({ ...p, [name]: v }));
  const countryError = fieldStatus(state, 'country', t.fieldErrors.country);

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <FormAlert state={state} waitLeft={waitLeft} />
      <TextInput
        id="signup-name"
        htmlName="fullName"
        size="lg"
        autoComplete="name"
        label={t.fields.fullName}
        value={values.fullName}
        onChange={set('fullName')}
        status={fieldStatus(state, 'fullName', t.fieldErrors.fullName)}
      />
      <TextInput
        id="signup-email"
        htmlName="email"
        type="email"
        size="lg"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        hasSpellCheck={false}
        label={t.fields.email}
        value={values.email}
        onChange={set('email')}
        status={fieldStatus(state, 'email', t.fieldErrors.email)}
      />
      <TextInput
        id="signup-phone"
        htmlName="phone"
        type="tel"
        size="lg"
        autoComplete="tel"
        label={t.fields.phone}
        description={t.fields.phoneHint}
        value={values.phone}
        onChange={set('phone')}
        status={fieldStatus(state, 'phone', t.fieldErrors.phone)}
      />
      <Field htmlFor="signup-country" label={t.fields.country}>
        <select
          id="signup-country"
          name="country"
          autoComplete="country"
          className={controlStyles}
          value={values.country}
          onChange={(e) => set('country')(e.target.value)}
          aria-invalid={countryError ? true : undefined}
          aria-describedby={countryError ? 'signup-country-error' : undefined}
        >
          <option value="">{t.fields.chooseCountry}</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        {countryError ? (
          <p id="signup-country-error" className="text-sm font-semibold text-brick-700">
            {countryError.message}
          </p>
        ) : null}
      </Field>
      <TextInput
        id="signup-password"
        htmlName="password"
        type="password"
        size="lg"
        autoComplete="new-password"
        label={t.fields.password}
        description={t.fields.passwordHint}
        value={password}
        onChange={setPassword}
        status={fieldStatus(state, 'password', t.fieldErrors.newPassword)}
      />
      <CheckboxInput
        htmlName="acceptTerms"
        label={t.fields.terms}
        value={terms}
        onChange={setTerms}
        status={fieldStatus(state, 'acceptTerms', t.fieldErrors.acceptTerms)}
      />
      <Button
        type="submit"
        size="lg"
        label={pending ? t.working : t.signup.submit}
        isLoading={pending}
        isDisabled={waitLeft > 0}
      />
      <p className="text-stone-700">
        {t.signup.haveAccount}{' '}
        <Link href="/login" className={linkClass}>
          {t.signup.login}
        </Link>
      </p>
    </form>
  );
}
