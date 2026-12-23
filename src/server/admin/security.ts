import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { qrPath } from '@/components/admin/QrCode';
import { getDictionary } from '@/i18n';
import type { SecurityActionState } from '@/lib/admin/security-state';
import { passwordSchema, uuidSchema } from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { assertSameOrigin } from '@/server/security/csrf';
import { requireSuperadmin } from '@/server/session/admin';
import { callContext } from '@/server/session/context';

/*
 * My security: the signed-in admin's password, authenticator app, recovery
 * codes and sessions. Each action checks the Origin, validates with Zod and
 * checks the session; the backend enforces re-auth, rate limits and the
 * rules (docs/api/backend-security-requirements.md).
 */

export const SECURITY_PATH = '/admin/security';
const t = () => getDictionary('en').admin.security;
const now = () => Date.now();
const fail = (
  message: string,
  fields?: Extract<SecurityActionState, { status: 'error' }>['fields'],
): SecurityActionState => ({ status: 'error', message, ...(fields ? { fields } : {}), at: now() });
const text = (form: FormData, name: string) => {
  const v = form.get(name);
  return typeof v === 'string' ? v : '';
};

/** "Firefox on Windows", from a user-agent string. Never shown raw on this screen. */
export function deviceSummary(userAgent: string | undefined): string {
  const d = t().sessions.device;
  if (!userAgent) return d.unknown;
  const ua = userAgent;
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\/|CriOS\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : null;
  const system = /iPhone|iPad|iPod/.test(ua)
    ? 'iPhone or iPad'
    : /Android/.test(ua)
      ? 'Android'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'macOS'
          : /Linux|CrOS/.test(ua)
            ? 'Linux'
            : null;
  if (browser && system) return d.on(browser, system);
  return browser ?? system ?? d.unknown;
}

export type SessionRow = {
  id: string;
  device: string;
  ipPrefix: string | null;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
};

/** This admin's sessions for the screen: the device as words, never the raw string. */
export async function loadSessions(token: string): Promise<SessionRow[]> {
  const list = await getApi().adminAuth.listSessions(token, await callContext());
  return list
    .map((s) => ({
      id: s.id,
      device: deviceSummary(s.userAgent),
      ipPrefix: s.ipPrefix ?? null,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      current: s.current,
    }))
    .sort(
      (a, b) => Number(b.current) - Number(a.current) || b.lastSeenAt.localeCompare(a.lastSeenAt),
    );
}

/** Rate limited: the message says how long to wait. */
const waitMessage = (e: { retryAfter?: number }) =>
  t().errors.wait(Math.max(1, Math.ceil((e.retryAfter ?? 60) / 60)));

// ---------------------------------------------------------------- password

const passwordForm = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: passwordSchema,
    confirmPassword: z.string().max(128),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'] });

export async function runChangePassword(form: FormData): Promise<SecurityActionState> {
  await assertSameOrigin();
  const p = t().password;
  const parsed = passwordForm.safeParse({
    currentPassword: text(form, 'currentPassword'),
    newPassword: text(form, 'newPassword'),
    confirmPassword: text(form, 'confirmPassword'),
  });
  if (!parsed.success) {
    const fields: NonNullable<Extract<SecurityActionState, { status: 'error' }>['fields']> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === 'currentPassword') fields.currentPassword = p.errors.current;
      if (field === 'newPassword') fields.newPassword = p.errors.short;
      if (field === 'confirmPassword') fields.confirmPassword = p.errors.mismatch;
    }
    return fail(p.errors.check, fields);
  }
  const { accessToken } = await requireSuperadmin(SECURITY_PATH);
  try {
    await getApi().adminAuth.changePassword(
      accessToken,
      { currentPassword: parsed.data.currentPassword, newPassword: parsed.data.newPassword },
      await callContext(),
    );
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.status === 429) return fail(waitMessage(e));
    if (e.status === 422) {
      const codes = new Map((e.fields ?? []).map((f) => [f.path, f.code]));
      if (codes.get('currentPassword') === 'incorrect') {
        return fail(p.errors.check, { currentPassword: p.errors.incorrect });
      }
      if (codes.get('newPassword') === 'reused') {
        return fail(p.errors.check, { newPassword: p.errors.reused });
      }
      if (codes.has('newPassword')) return fail(p.errors.check, { newPassword: p.errors.weak });
    }
    return fail(t().errors.general);
  }
  revalidatePath(SECURITY_PATH);
  return { status: 'saved', message: p.changed, at: now() };
}

// ---------------------------------------------------------------- recovery codes

export async function runNewRecoveryCodes(): Promise<SecurityActionState> {
  await assertSameOrigin();
  const { accessToken } = await requireSuperadmin(SECURITY_PATH);
  try {
    const { recoveryCodes } = await getApi().adminAuth.newRecoveryCodes(
      accessToken,
      await callContext(),
    );
    revalidatePath(SECURITY_PATH);
    return { status: 'codes', codes: recoveryCodes, at: now() };
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.code === 'reauth_required') return { status: 'reauth', method: 'any', at: now() };
    return fail(t().errors.general);
  }
}

// ---------------------------------------------------------------- new authenticator

export async function runStartRotation(): Promise<SecurityActionState> {
  await assertSameOrigin();
  const { accessToken } = await requireSuperadmin(SECURITY_PATH);
  try {
    const { otpauthUri, secret } = await getApi().adminAuth.mfaRotateStart(
      accessToken,
      await callContext(),
    );
    // The QR code is drawn here, so the key goes to the browser only inside this answer.
    return { status: 'rotation', qr: qrPath(otpauthUri), secret, at: now() };
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.code === 'reauth_required') return { status: 'reauth', method: 'code', at: now() };
    return fail(t().errors.general);
  }
}

const codeForm = z.object({ code: z.string().regex(/^\d{6}$/) });

export async function runConfirmRotation(form: FormData): Promise<SecurityActionState> {
  await assertSameOrigin();
  const a = t().authenticator;
  const parsed = codeForm.safeParse({ code: text(form, 'code').replace(/\s/g, '') });
  if (!parsed.success) return fail(a.errors.check, { code: a.errors.format });
  const { accessToken } = await requireSuperadmin(SECURITY_PATH);
  try {
    await getApi().adminAuth.mfaRotateConfirm(accessToken, parsed.data, await callContext());
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.status === 422) return fail(a.errors.check, { code: a.errors.wrong });
    if (e.status === 409) return fail(a.errors.lapsed);
    if (e.status === 429) return fail(waitMessage(e));
    return fail(t().errors.general);
  }
  revalidatePath(SECURITY_PATH);
  return { status: 'saved', message: a.moved, at: now() };
}

// ---------------------------------------------------------------- sessions

export async function runRevokeSession(form: FormData): Promise<SecurityActionState> {
  await assertSameOrigin();
  const s = t().sessions;
  const id = uuidSchema.safeParse(form.get('id'));
  if (!id.success) return fail(t().errors.general);
  const { accessToken } = await requireSuperadmin(SECURITY_PATH);
  try {
    await getApi().adminAuth.revokeSession(accessToken, id.data, await callContext());
  } catch (e) {
    if (!isBackendError(e)) throw e;
    // Already ended elsewhere: the list just needs refreshing.
    if (e.status === 404) {
      revalidatePath(SECURITY_PATH);
      return { status: 'saved', message: s.alreadyGone, at: now() };
    }
    if (e.status === 409) return fail(s.errors.current);
    return fail(t().errors.general);
  }
  revalidatePath(SECURITY_PATH);
  return { status: 'saved', message: s.signedOut, at: now() };
}

export async function runRevokeOtherSessions(): Promise<SecurityActionState> {
  await assertSameOrigin();
  const { accessToken } = await requireSuperadmin(SECURITY_PATH);
  try {
    await getApi().adminAuth.revokeOtherSessions(accessToken, await callContext());
  } catch (e) {
    if (!isBackendError(e)) throw e;
    return fail(t().errors.general);
  }
  revalidatePath(SECURITY_PATH);
  return { status: 'saved', message: t().sessions.othersSignedOut, at: now() };
}
