'use server';

import type { FormState } from '@/lib/auth-forms';
import * as forms from '@/server/auth/visitor-forms';

// Thin Server Action entry points for useActionState. The logic, checks and
// tests are in src/server/auth/visitor-forms.ts.

export async function loginAction(_prev: FormState, form: FormData): Promise<FormState> {
  return forms.login(form);
}

export async function signupAction(_prev: FormState, form: FormData): Promise<FormState> {
  return forms.signup(form);
}

export async function resendVerificationAction(
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  return forms.resendVerification(form);
}

export async function forgotPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  return forms.forgotPassword(form);
}

export async function verifyEmailAction(_prev: FormState, form: FormData): Promise<FormState> {
  return forms.verifyEmail(form);
}

export async function resetPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  return forms.resetPassword(form);
}

export async function logoutAction(): Promise<void> {
  await forms.logout();
}
