'use server';

import type { SecurityActionState } from '@/lib/admin/security-state';
import {
  runChangePassword,
  runConfirmRotation,
  runNewRecoveryCodes,
  runRevokeOtherSessions,
  runRevokeSession,
  runStartRotation,
} from '@/server/admin/security';

/* Thin entry points; the checks and their tests are in src/server/admin/security.ts. */

export async function changePasswordAction(
  _prev: SecurityActionState,
  form: FormData,
): Promise<SecurityActionState> {
  return runChangePassword(form);
}

export async function newRecoveryCodesAction(): Promise<SecurityActionState> {
  return runNewRecoveryCodes();
}

export async function startRotationAction(): Promise<SecurityActionState> {
  return runStartRotation();
}

export async function confirmRotationAction(
  _prev: SecurityActionState,
  form: FormData,
): Promise<SecurityActionState> {
  return runConfirmRotation(form);
}

export async function revokeSessionAction(
  _prev: SecurityActionState,
  form: FormData,
): Promise<SecurityActionState> {
  return runRevokeSession(form);
}

export async function revokeOtherSessionsAction(): Promise<SecurityActionState> {
  return runRevokeOtherSessions();
}
