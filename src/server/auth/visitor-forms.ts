import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { AuthErrorCode, AuthField, FormState, KeptValues } from '@/lib/auth-forms';
import { TERMS_VERSION } from '@/lib/auth-forms';
import { countryCodes } from '@/lib/countries';
import { safeReturnTo } from '@/lib/return-to';
import {
  emailRequestSchema,
  loginRequestSchema,
  passwordSchema,
  signupRequestSchema,
  tokenRequestSchema,
} from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { serverEnv } from '@/server/env';
import { assertSameOrigin, CsrfError } from '@/server/security/csrf';
import { callContext } from '@/server/session/context';
import { clearSession, readSession, writeSession } from '@/server/session/cookies';

/**
 * The visitor auth forms, run as Server Actions (see src/app/(auth)/actions.ts).
 * Each one checks the Origin, validates with Zod, calls the backend and
 * answers with codes only. Success redirects; cookies are set only here.
 */

const KNOWN_FIELDS: readonly AuthField[] = [
  'email',
  'password',
  'newPassword',
  'confirmPassword',
  'fullName',
  'phone',
  'country',
  'acceptTerms',
];
const isField = (f: string): f is AuthField => (KNOWN_FIELDS as readonly string[]).includes(f);

const text = (form: FormData, name: string) => {
  const v = form.get(name);
  return typeof v === 'string' ? v : '';
};

function fail(
  code: AuthErrorCode,
  extra: Omit<Extract<FormState, { status: 'error' }>, 'status' | 'code' | 'at'> = {},
): FormState {
  return { status: 'error', code, ...extra, at: Date.now() };
}

const sent = (): FormState => ({ status: 'sent', at: Date.now() });

function fieldsOf(error: z.ZodError): AuthField[] {
  const fields = new Set<AuthField>();
  for (const issue of error.issues) {
    const f = String(issue.path[0] ?? '');
    if (isField(f)) fields.add(f);
  }
  return [...fields];
}

/** Backend errors as form answers. Anything else is a bug and goes to the error page. */
function fromBackend(e: unknown, values?: KeptValues): FormState {
  if (e instanceof CsrfError) return fail('forbidden');
  if (!isBackendError(e)) throw e;
  const keep = values ? { values } : {};
  if (e.status === 429) return fail('rate_limited', { retryAfter: e.retryAfter ?? 60, ...keep });
  if (e.status === 422) {
    const fields = (e.fields ?? []).map((f) => f.path.split('.')[0] ?? '').filter(isField);
    return fail('validation', { fields, ...keep });
  }
  if (e.status === 401 && e.code === 'invalid_credentials')
    return fail('invalid_credentials', keep);
  if (e.status === 401) return fail('expired_link', keep);
  if (e.status === 403) return fail('forbidden', keep);
  return fail('server', keep);
}

async function sameOrigin(): Promise<boolean> {
  try {
    await assertSameOrigin();
    return true;
  } catch (e) {
    if (e instanceof CsrfError) return false;
    throw e;
  }
}

/** Removes the spaces, dashes and brackets people type in phone numbers. */
const compactPhone = (phone: string) => phone.replace(/[\s().-]/g, '');

// ---------------------------------------------------------------- login and logout

export async function login(form: FormData): Promise<FormState> {
  const email = text(form, 'email').trim();
  const values = { email };
  if (!(await sameOrigin())) return fail('forbidden', { values });
  const parsed = loginRequestSchema.safeParse({ email, password: text(form, 'password') });
  if (!parsed.success) return fail('validation', { fields: fieldsOf(parsed.error), values });

  let target: string;
  try {
    const session = await getApi().auth.login(parsed.data, await callContext());
    writeSession(await cookies(), 'visitor', session, new Date(), serverEnv());
    target = safeReturnTo(text(form, 'returnTo'), '/account');
  } catch (e) {
    return fromBackend(e, values);
  }
  redirect(target);
}

/** Ends the session with the backend if it can, and always clears the cookies here. */
export async function logout(): Promise<never> {
  await assertSameOrigin();
  const env = serverEnv();
  const jar = await cookies();
  const { refresh } = readSession(jar, 'visitor', env);
  if (refresh) {
    try {
      await getApi().auth.logout(refresh, await callContext());
    } catch (e) {
      // The cookies go either way; a session the backend could not end expires on its own.
      if (!isBackendError(e)) throw e;
    }
  }
  clearSession(jar, 'visitor', env);
  redirect('/');
}

// ---------------------------------------------------------------- signup and email

export async function signup(form: FormData): Promise<FormState> {
  const values: KeptValues = {
    fullName: text(form, 'fullName'),
    email: text(form, 'email').trim(),
    phone: text(form, 'phone'),
    country: text(form, 'country'),
  };
  if (!(await sameOrigin())) return fail('forbidden', { values });
  const parsed = signupRequestSchema
    .extend({ country: z.string().refine((c) => countryCodes.includes(c)) })
    .safeParse({
      ...values,
      phone: compactPhone(values.phone ?? ''),
      password: text(form, 'password'),
      acceptTerms: form.get('acceptTerms') === 'on',
      termsVersion: TERMS_VERSION,
    });
  if (!parsed.success) return fail('validation', { fields: fieldsOf(parsed.error), values });

  try {
    await getApi().auth.signup(parsed.data, await callContext());
  } catch (e) {
    return fromBackend(e, values);
  }
  // The same page whether the email was new or not: it never says which.
  redirect('/signup/check-email');
}

export async function resendVerification(form: FormData): Promise<FormState> {
  return sendEmailLink(form, (input, ctx) => getApi().auth.resendVerification(input, ctx));
}

export async function forgotPassword(form: FormData): Promise<FormState> {
  return sendEmailLink(form, (input, ctx) => getApi().auth.forgotPassword(input, ctx));
}

async function sendEmailLink(
  form: FormData,
  send: (input: { email: string }, ctx: Awaited<ReturnType<typeof callContext>>) => Promise<void>,
): Promise<FormState> {
  const values = { email: text(form, 'email').trim() };
  if (!(await sameOrigin())) return fail('forbidden', { values });
  const parsed = emailRequestSchema.safeParse(values);
  if (!parsed.success) return fail('validation', { fields: ['email'], values });
  try {
    await send(parsed.data, await callContext());
  } catch (e) {
    return fromBackend(e, values);
  }
  return sent();
}

export async function verifyEmail(form: FormData): Promise<FormState> {
  if (!(await sameOrigin())) return fail('forbidden');
  const parsed = tokenRequestSchema.safeParse({ token: text(form, 'token') });
  if (!parsed.success) return fail('expired_link');
  try {
    await getApi().auth.verifyEmail(parsed.data.token, await callContext());
  } catch (e) {
    return fromBackend(e);
  }
  redirect('/login?notice=verified');
}

export async function resetPassword(form: FormData): Promise<FormState> {
  if (!(await sameOrigin())) return fail('forbidden');
  const password = text(form, 'password');
  if (password !== text(form, 'confirmPassword'))
    return fail('validation', { fields: ['confirmPassword'] });
  if (!passwordSchema.safeParse(password).success)
    return fail('validation', { fields: ['newPassword'] });
  const token = tokenRequestSchema.safeParse({ token: text(form, 'token') });
  if (!token.success) return fail('expired_link');
  try {
    await getApi().auth.resetPassword({ token: token.data.token, password }, await callContext());
  } catch (e) {
    return fromBackend(e);
  }
  redirect('/login?notice=password-reset');
}
