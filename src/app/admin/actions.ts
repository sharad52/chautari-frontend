'use server';

import type { FormState } from '@/lib/auth-forms';
import * as forms from '@/server/auth/admin-forms';
import type { KeepAliveResult } from '@/server/auth/admin-forms';

// Thin Server Action entry points. The checks and tests live in
// src/server/auth/admin-forms.ts; every action there checks Origin and the session.

export async function adminLoginAction(_prev: FormState, form: FormData): Promise<FormState> {
  return forms.login(form);
}

export async function adminVerifyAction(_prev: FormState, form: FormData): Promise<FormState> {
  return forms.verifyMfa(form);
}

export async function adminEnrolAction(_prev: FormState, form: FormData): Promise<FormState> {
  return forms.confirmEnrolment(form);
}

export async function adminReauthAction(_prev: FormState, form: FormData): Promise<FormState> {
  return forms.reauth(form);
}

export async function adminKeepAliveAction(): Promise<KeepAliveResult> {
  return forms.keepAlive();
}

export async function adminLogoutAction(): Promise<void> {
  await forms.logout();
}
