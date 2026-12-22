import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { AuthErrorCode, AuthField, FormState, KeptValues } from '@/lib/auth-forms';
import { safeReturnTo } from '@/lib/return-to';
import {
  adminLoginRequestSchema,
  mfaEnrolConfirmRequestSchema,
  mfaVerifyRequestSchema,
  reauthRequestSchema,
  type AdminMe,
} from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { serverEnv } from '@/server/env';
import { assertSameOrigin, CsrfError } from '@/server/security/csrf';
import { isFullAdmin, type AdminSessionInfo } from '@/server/session/admin';
import { callContext } from '@/server/session/context';
import {
  clearMfaPending,
  clearSession,
  readMfaPending,
  readSession,
  writeMfaPending,
  writeSession,
} from '@/server/session/cookies';
import { isAuthRejection } from '@/server/session/visitor';

/**
 * Superadmin login and session actions, run as Server Actions (see
 * src/app/admin/actions.ts). Each checks the Origin and validates with Zod.
 * Attempt limits, lockout, CAPTCHA checks and TOTP replay protection are the
 * backend's job (docs/api/backend-security-requirements.md); nothing here
 * counts attempts.
 */

const ADMIN_HOME = '/admin';
const WITHIN = { within: '/admin' } as const;
const RESTART = '/admin/login?reason=step';

const text = (form: FormData, name: string) => {
  const v = form.get(name);
  return typeof v === 'string' ? v : '';
};

type ErrorExtra = Omit<Extract<FormState, { status: 'error' }>, 'status' | 'code' | 'at'>;
const fail = (code: AuthErrorCode, extra: ErrorExtra = {}): FormState => ({
  status: 'error',
  code,
  ...extra,
  at: Date.now(),
});

async function originOk(): Promise<boolean> {
  try {
    await assertSameOrigin();
    return true;
  } catch (e) {
    if (e instanceof CsrfError) return false;
    throw e;
  }
}

/** Backend errors as form answers. Anything else goes to the error page. */
function fromBackend(e: unknown, values?: KeptValues): FormState {
  if (!isBackendError(e)) throw e;
  const keep: ErrorExtra = values ? { values } : {};
  if (e.captchaRequired) keep.captchaRequired = true;
  if (e.status === 429) return fail('rate_limited', { retryAfter: e.retryAfter ?? 60, ...keep });
  if (e.status === 422) return fail('validation', keep);
  if (e.code === 'invalid_credentials') return fail('invalid_credentials', keep);
  if (e.code === 'invalid_mfa_code') return fail('invalid_code', keep);
  if (e.status === 401 || e.status === 403) return fail('unauthorized', keep);
  return fail('server', keep);
}

/** The next step's path, with returnTo only when it is a page inside /admin. */
function withReturnTo(path: string, raw: string): string {
  const returnTo = safeReturnTo(raw, ADMIN_HOME, WITHIN);
  return returnTo === ADMIN_HOME ? path : `${path}?returnTo=${encodeURIComponent(returnTo)}`;
}

/** "123 456" and "123-456" as people paste them. */
const compactCode = (v: string) => v.replace(/[\s-]/g, '');
/** Recovery codes in any case, with or without the dash. */
function normaliseRecovery(v: string): string {
  const raw = v.replace(/\s/g, '').toUpperCase();
  return /^[A-Z0-9]{10}$/.test(raw) ? `${raw.slice(0, 5)}-${raw.slice(5)}` : raw;
}

// ---------------------------------------------------------------- session for actions

/**
 * The admin session for a Server Action or Route Handler. An expired access
 * token is renewed here with the refresh token (actions may set cookies);
 * a refused one clears the admin cookies. Never trusts a visitor cookie or
 * the pending-MFA cookie.
 */
export async function currentAdmin(): Promise<AdminSessionInfo | null> {
  const env = serverEnv();
  const jar = await cookies();
  const api = getApi();
  const ctx = await callContext();
  const { access, refresh } = readSession(jar, 'admin', env);
  const check = async (token: string): Promise<AdminSessionInfo | null> => {
    const admin = await api.adminAuth.me(token, ctx);
    return isFullAdmin(admin) ? { admin, accessToken: token, checkedAt: Date.now() } : null;
  };
  try {
    if (access) {
      try {
        return await check(access);
      } catch (e) {
        if (!isAuthRejection(e) || !refresh) throw e;
      }
    }
    if (!refresh) return null;
    const pair = await api.adminAuth.refresh(refresh, ctx);
    writeSession(jar, 'admin', pair, new Date(), env);
    return await check(pair.accessToken);
  } catch (e) {
    if (isAuthRejection(e)) {
      clearSession(jar, 'admin', env);
      return null;
    }
    throw e;
  }
}

/** Sensitive actions call this and answer `reauth_required` when it is false. */
export function hasRecentReauth(admin: AdminMe, now: Date = new Date()): boolean {
  return Boolean(admin.reauthUntil && Date.parse(admin.reauthUntil) > now.getTime());
}

// ---------------------------------------------------------------- login steps

export async function login(form: FormData): Promise<FormState> {
  const email = text(form, 'email').trim();
  const values = { email };
  if (!(await originOk())) return fail('forbidden', { values });
  const captchaToken = text(form, 'captchaToken');
  const parsed = adminLoginRequestSchema.safeParse({
    email,
    password: text(form, 'password'),
    ...(captchaToken ? { captchaToken } : {}),
  });
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))].filter(
      (f): f is AuthField => f === 'email' || f === 'password',
    );
    return fail('validation', { fields, values });
  }

  let target: string;
  try {
    const challenge = await getApi().adminAuth.login(parsed.data, await callContext());
    writeMfaPending(
      await cookies(),
      challenge.mfaToken,
      challenge.expiresAt,
      new Date(),
      serverEnv(),
    );
    const step = challenge.enrolmentRequired ? '/admin/login/enrol' : '/admin/login/verify';
    target = withReturnTo(step, text(form, 'returnTo'));
  } catch (e) {
    return fromBackend(e, values);
  }
  redirect(target);
}

export async function verifyMfa(form: FormData): Promise<FormState> {
  if (!(await originOk())) return fail('forbidden');
  const env = serverEnv();
  const jar = await cookies();
  const mfaToken = readMfaPending(jar, env);
  if (!mfaToken) redirect(RESTART);

  const useRecovery = form.has('recoveryCode');
  const parsed = mfaVerifyRequestSchema.safeParse(
    useRecovery
      ? { mfaToken, recoveryCode: normaliseRecovery(text(form, 'recoveryCode')) }
      : { mfaToken, code: compactCode(text(form, 'code')) },
  );
  if (!parsed.success)
    return fail('validation', { fields: [useRecovery ? 'recoveryCode' : 'code'] });

  let target: string;
  try {
    const session = await getApi().adminAuth.mfaVerify(parsed.data, await callContext());
    writeSession(jar, 'admin', session, new Date(), env);
    clearMfaPending(jar, env);
    target = safeReturnTo(text(form, 'returnTo'), ADMIN_HOME, WITHIN);
  } catch (e) {
    const answer = fromBackend(e);
    if (answer.status === 'error' && answer.code === 'unauthorized') {
      // The step expired or ran out of tries: start again from the password.
      clearMfaPending(jar, env);
      redirect(RESTART);
    }
    return answer;
  }
  redirect(target);
}

export type Enrolment =
  | { status: 'ready'; otpauthUri: string; secret: string }
  | { status: 'missing' }
  | { status: 'not_allowed' };

/**
 * Starts MFA enrolment for the enrol page. The backend allows it only for an
 * admin created by the CLI less than 24 hours ago who has not enrolled yet.
 */
export async function enrolment(): Promise<Enrolment> {
  const mfaToken = readMfaPending(await cookies(), serverEnv());
  if (!mfaToken) return { status: 'missing' };
  try {
    return {
      status: 'ready',
      ...(await getApi().adminAuth.mfaEnrolStart(mfaToken, await callContext())),
    };
  } catch (e) {
    if (isBackendError(e) && e.status === 403) return { status: 'not_allowed' };
    if (isBackendError(e) && e.status === 401) return { status: 'missing' };
    throw e;
  }
}

export async function confirmEnrolment(form: FormData): Promise<FormState> {
  if (!(await originOk())) return fail('forbidden');
  const env = serverEnv();
  const jar = await cookies();
  const mfaToken = readMfaPending(jar, env);
  if (!mfaToken) redirect(RESTART);

  const parsed = mfaEnrolConfirmRequestSchema.safeParse({
    mfaToken,
    code: compactCode(text(form, 'code')),
  });
  if (!parsed.success) return fail('validation', { fields: ['code'] });
  try {
    const result = await getApi().adminAuth.mfaEnrolConfirm(parsed.data, await callContext());
    writeSession(jar, 'admin', result, new Date(), env);
    clearMfaPending(jar, env);
    return {
      status: 'enrolled',
      recoveryCodes: result.recoveryCodes,
      next: safeReturnTo(text(form, 'returnTo'), ADMIN_HOME, WITHIN),
      at: Date.now(),
    };
  } catch (e) {
    const answer = fromBackend(e);
    if (answer.status === 'error' && answer.code === 'unauthorized') {
      clearMfaPending(jar, env);
      redirect(RESTART);
    }
    return answer;
  }
}

// ---------------------------------------------------------------- signed-in actions

export type KeepAliveResult =
  | { ok: true; idleExpiresAt: string; absoluteExpiresAt: string; checkedAt: number }
  | { ok: false; code: 'unauthorized' | 'forbidden' };

/** "Stay signed in": any authenticated request resets the backend's idle timer. */
export async function keepAlive(): Promise<KeepAliveResult> {
  if (!(await originOk())) return { ok: false, code: 'forbidden' };
  const session = await currentAdmin();
  if (!session) return { ok: false, code: 'unauthorized' };
  return {
    ok: true,
    idleExpiresAt: session.admin.idleExpiresAt,
    absoluteExpiresAt: session.admin.absoluteExpiresAt,
    checkedAt: session.checkedAt,
  };
}

const reauthInput = z.union([
  z.object({ code: z.string() }).transform(({ code }) => ({ code: compactCode(code) })),
  z.object({ password: z.string() }),
]);

/** Confirms the password or a TOTP code again; opens a short window for sensitive actions. */
export async function reauth(form: FormData): Promise<FormState> {
  if (!(await originOk())) return fail('forbidden');
  const session = await currentAdmin();
  if (!session) return fail('unauthorized');
  const raw = form.has('code')
    ? { code: text(form, 'code') }
    : { password: text(form, 'password') };
  const parsed = reauthRequestSchema.safeParse(reauthInput.parse(raw));
  if (!parsed.success)
    return fail('validation', { fields: [form.has('code') ? 'code' : 'password'] });
  try {
    await getApi().adminAuth.reauth(session.accessToken, parsed.data, await callContext());
  } catch (e) {
    return fromBackend(e);
  }
  return { status: 'sent', at: Date.now() };
}

/** Ends the admin session with the backend if it can; always clears the admin cookies. */
export async function logout(): Promise<never> {
  await assertSameOrigin();
  const env = serverEnv();
  const jar = await cookies();
  const { refresh } = readSession(jar, 'admin', env);
  if (refresh) {
    try {
      await getApi().adminAuth.logout(refresh, await callContext());
    } catch (e) {
      if (!isBackendError(e)) throw e;
    }
  }
  clearSession(jar, 'admin', env);
  redirect('/admin/login?reason=signed-out');
}
