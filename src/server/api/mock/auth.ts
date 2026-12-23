import 'server-only';
import {
  adminLoginRequestSchema,
  changePasswordRequestSchema,
  emailRequestSchema,
  mfaRotateConfirmRequestSchema,
  loginRequestSchema,
  mfaEnrolConfirmRequestSchema,
  mfaVerifyRequestSchema,
  reauthRequestSchema,
  resetPasswordRequestSchema,
  signupRequestSchema,
  type AdminMe,
  type AdminUser,
  type SessionInfo,
  type TokenPair,
  type Visitor,
} from '@/lib/schemas';
import { BackendError } from '../errors';
import type { AdminAuthApi, CallContext, VisitorAuthApi } from '../types';
import { ipPrefix, type AuditInput } from './audit';
import { parseOr422 } from './collection';
import { newToken, newUuid, type Random } from './ids';
import { digest, DUMMY_HASH, hashPassword, verifyPassword } from './password';
import type { AdminRecord, AuthStore, SessionKind, SessionRecord, VisitorRecord } from './store';
import { base32Encode, verifyTotp } from './totp';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Lifetimes from docs/architecture/auth-and-admin.md. */
export const LIFETIMES = {
  visitor: { access: 15 * MIN, refresh: 30 * DAY, absolute: 90 * DAY, idle: null },
  admin: { access: 5 * MIN, refresh: 15 * MIN, absolute: 8 * HOUR, idle: 15 * MIN },
  mfaChallenge: 5 * MIN,
  reauth: 5 * MIN,
  refreshReuseGrace: 30_000,
  emailToken: DAY,
  /** Browser MFA enrolment is allowed only this long after CLI creation. */
  enrolmentWindow: DAY,
  /** An unconfirmed move to a new authenticator app lapses after this. */
  mfaRotation: 10 * MIN,
} as const;

export const RATE_LIMIT = {
  window: 15 * MIN,
  maxPerAccount: 5,
  captchaAfter: 3,
  maxPerIp: 20,
} as const;
const MAX_MFA_ATTEMPTS = 5;
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface AuthDeps {
  store: AuthStore;
  now: () => Date;
  random: Random;
  /** Development review only (see MOCK_ADMIN_FIXED_CODE): the main admin may use this code. */
  fixedCode?: { adminId: string; code: string };
  /** Appends to the audit log. */
  audit?: (input: AuditInput) => void;
}

const unauthorized = () => new BackendError(401, 'unauthorized');
const expired = () => new BackendError(401, 'session_expired');
const invalidCredentials = (captchaRequired: boolean) =>
  new BackendError(401, 'invalid_credentials', captchaRequired ? { captchaRequired } : {});

export function createAuth({ store, now, random, fixedCode, audit = () => {} }: AuthDeps) {
  const ms = () => now().getTime();
  const iso = (t: number) => new Date(t).toISOString();

  const isFixedCode = (adminId: string, code: string | undefined) =>
    fixedCode !== undefined && fixedCode.adminId === adminId && code === fixedCode.code;

  // ------------------------------------------------------------ rate limits

  function recent(key: string): number[] {
    const since = ms() - RATE_LIMIT.window;
    const list = (store.failures.get(key) ?? []).filter((t) => t > since);
    store.failures.set(key, list);
    return list;
  }

  function assertNotLimited(keys: Array<{ key: string; max: number }>): void {
    for (const { key, max } of keys) {
      const list = recent(key);
      if (list.length >= max) {
        const oldest = list[0] ?? ms();
        const retryAfter = Math.max(1, Math.ceil((oldest + RATE_LIMIT.window - ms()) / 1000));
        throw new BackendError(429, 'rate_limited', { retryAfter, captchaRequired: true });
      }
    }
  }

  function limitKeys(scope: string, email: string, ctx?: CallContext) {
    const keys: Array<{ key: string; max: number }> = [
      { key: `${scope}:email:${email}`, max: RATE_LIMIT.maxPerAccount },
    ];
    if (ctx?.clientIp) keys.push({ key: `${scope}:ip:${ctx.clientIp}`, max: RATE_LIMIT.maxPerIp });
    return keys;
  }

  /** Records a failure and returns whether the next try should show a CAPTCHA. */
  function recordFailure(scope: string, email: string, ctx?: CallContext): boolean {
    let captcha = false;
    for (const { key } of limitKeys(scope, email, ctx)) {
      const list = recent(key);
      list.push(ms());
      if (key.includes(':email:')) captcha = list.length >= RATE_LIMIT.captchaAfter;
    }
    return captcha;
  }

  // ------------------------------------------------------------ sessions

  function issue(session: SessionRecord): TokenPair {
    const life = LIFETIMES[session.kind];
    const accessToken = newToken(random);
    const refreshToken = newToken(random);
    const accessExpires = Math.min(ms() + life.access, session.absoluteExpiresAt);
    const refreshExpires = Math.min(ms() + life.refresh, session.absoluteExpiresAt);
    store.access.set(digest(accessToken), { sessionId: session.id, expiresAt: accessExpires });
    store.refresh.set(digest(refreshToken), {
      sessionId: session.id,
      expiresAt: refreshExpires,
      rotatedAt: null,
      replacement: null,
    });
    return {
      accessToken,
      accessTokenExpiresAt: iso(accessExpires),
      refreshToken,
      refreshTokenExpiresAt: iso(refreshExpires),
    };
  }

  function openSession(kind: SessionKind, userId: string, ctx?: CallContext): TokenPair {
    const session: SessionRecord = {
      ...(ctx?.userAgent ? { userAgent: ctx.userAgent.slice(0, 200) } : {}),
      ipPrefix: ipPrefix(ctx?.clientIp),
      id: newUuid(random),
      kind,
      userId,
      createdAt: ms(),
      lastSeenAt: ms(),
      absoluteExpiresAt: ms() + LIFETIMES[kind].absolute,
      revoked: false,
      reauthUntil: null,
    };
    store.sessions.set(session.id, session);
    return issue(session);
  }

  function revoke(session: SessionRecord): void {
    session.revoked = true;
  }

  /** Throws unless the session is live; ends it when it has timed out. */
  function assertLive(session: SessionRecord | undefined): SessionRecord {
    if (!session || session.revoked) throw unauthorized();
    const idle = LIFETIMES[session.kind].idle;
    if (ms() >= session.absoluteExpiresAt || (idle !== null && ms() - session.lastSeenAt >= idle)) {
      revoke(session);
      throw expired();
    }
    return session;
  }

  /** The session behind an access token, checked for the right kind (else 403). */
  function sessionFor(accessToken: string, kind: SessionKind): SessionRecord {
    const record = store.access.get(digest(accessToken));
    if (!record) throw unauthorized();
    const session = assertLive(store.sessions.get(record.sessionId));
    if (ms() >= record.expiresAt) throw expired();
    if (session.kind !== kind) throw new BackendError(403, 'forbidden');
    session.lastSeenAt = ms();
    return session;
  }

  function refresh(refreshToken: string, kind: SessionKind): TokenPair {
    const key = digest(refreshToken);
    const record = store.refresh.get(key);
    if (!record) throw unauthorized();
    const session = store.sessions.get(record.sessionId);
    if (!session || session.kind !== kind) throw unauthorized();
    if (record.rotatedAt !== null) {
      // Two tabs refreshing at once get the same new pair; later reuse means theft.
      if (
        ms() - record.rotatedAt <= LIFETIMES.refreshReuseGrace &&
        record.replacement &&
        !session.revoked
      ) {
        const access = store.access.get(digest(record.replacement.accessToken));
        const next = store.refresh.get(digest(record.replacement.refreshToken));
        if (access && next) {
          return {
            ...record.replacement,
            accessTokenExpiresAt: iso(access.expiresAt),
            refreshTokenExpiresAt: iso(next.expiresAt),
          };
        }
      }
      revoke(session);
      throw unauthorized();
    }
    assertLive(session);
    if (ms() >= record.expiresAt) {
      revoke(session);
      throw expired();
    }
    session.lastSeenAt = ms();
    const pair = issue(session);
    record.rotatedAt = ms();
    record.replacement = { accessToken: pair.accessToken, refreshToken: pair.refreshToken };
    return pair;
  }

  function logout(refreshToken: string, kind: SessionKind): void {
    const record = store.refresh.get(digest(refreshToken));
    const session = record ? store.sessions.get(record.sessionId) : undefined;
    if (!session || session.kind !== kind) throw unauthorized();
    revoke(session);
  }

  // ------------------------------------------------------------ visitors

  const visitorByEmail = (email: string) =>
    [...store.visitors.values()].find((v) => v.email === email.toLowerCase());

  const publicVisitor = ({ passwordHash: _hash, ...visitor }: VisitorRecord): Visitor => {
    void _hash;
    return structuredClone(visitor);
  };

  function emailToken(visitorId: string, kind: 'verify' | 'reset'): string {
    const token = newToken(random);
    store.emailTokens.set(digest(token), {
      visitorId,
      kind,
      expiresAt: ms() + LIFETIMES.emailToken,
    });
    return token;
  }

  function consumeEmailToken(token: string, kind: 'verify' | 'reset'): VisitorRecord {
    const key = digest(token);
    const record = store.emailTokens.get(key);
    const visitor = record ? store.visitors.get(record.visitorId) : undefined;
    if (!record || record.kind !== kind || ms() >= record.expiresAt || !visitor)
      throw unauthorized();
    store.emailTokens.delete(key);
    return visitor;
  }

  const visitorAuth: VisitorAuthApi = {
    async signup(input) {
      const data = parseOr422(signupRequestSchema, input);
      const email = data.email.toLowerCase();
      const existing = visitorByEmail(email);
      if (existing) {
        store.outbox.push({ to: email, kind: 'signup_existing', token: null });
        return;
      }
      const visitor: VisitorRecord = {
        id: newUuid(random),
        email,
        fullName: data.fullName,
        phone: data.phone,
        country: data.country,
        emailVerifiedAt: null,
        status: 'active',
        createdAt: now().toISOString(),
        lastLoginAt: null,
        passwordHash: hashPassword(data.password),
      };
      store.visitors.set(visitor.id, visitor);
      store.outbox.push({ to: email, kind: 'verify', token: emailToken(visitor.id, 'verify') });
    },

    async verifyEmail(token) {
      const visitor = consumeEmailToken(token, 'verify');
      visitor.emailVerifiedAt ??= now().toISOString();
    },

    async resendVerification(input) {
      const { email } = parseOr422(emailRequestSchema, input);
      const visitor = visitorByEmail(email);
      if (visitor && !visitor.emailVerifiedAt) {
        store.outbox.push({
          to: visitor.email,
          kind: 'verify',
          token: emailToken(visitor.id, 'verify'),
        });
      }
    },

    async login(input, ctx) {
      const data = parseOr422(loginRequestSchema, input);
      const email = data.email.toLowerCase();
      assertNotLimited(limitKeys('visitor', email, ctx));
      const visitor = visitorByEmail(email);
      const ok = verifyPassword(data.password, visitor?.passwordHash ?? DUMMY_HASH);
      if (!visitor || !ok || visitor.status !== 'active') {
        throw invalidCredentials(recordFailure('visitor', email, ctx));
      }
      store.failures.delete(`visitor:email:${email}`);
      visitor.lastLoginAt = now().toISOString();
      return { ...openSession('visitor', visitor.id, ctx), visitor: publicVisitor(visitor) };
    },

    async refresh(refreshToken) {
      return refresh(refreshToken, 'visitor');
    },

    async logout(refreshToken) {
      logout(refreshToken, 'visitor');
    },

    async me(accessToken) {
      return publicVisitor(requireVisitor(accessToken));
    },

    async forgotPassword(input) {
      const { email } = parseOr422(emailRequestSchema, input);
      const visitor = visitorByEmail(email);
      if (visitor && visitor.status === 'active') {
        store.outbox.push({
          to: visitor.email,
          kind: 'reset',
          token: emailToken(visitor.id, 'reset'),
        });
      }
    },

    async resetPassword(input) {
      const data = parseOr422(resetPasswordRequestSchema, input);
      const visitor = consumeEmailToken(data.token, 'reset');
      visitor.passwordHash = hashPassword(data.password);
      revokeSessionsOf('visitor', visitor.id);
    },
  };

  // ------------------------------------------------------------ superadmin

  const adminByEmail = (email: string) =>
    [...store.admins.values()].find((a) => a.email === email.toLowerCase());

  const adminUser = (a: AdminRecord): AdminUser => ({
    id: a.id,
    email: a.email,
    name: a.name,
    role: 'superadmin',
    status: a.status,
    mfaEnrolled: a.mfaEnrolled,
    lastLoginAt: a.lastLoginAt,
  });

  function challengeFor(mfaToken: string) {
    const key = digest(mfaToken);
    const challenge = store.challenges.get(key);
    const admin = challenge ? store.admins.get(challenge.adminId) : undefined;
    if (!challenge || !admin || admin.status !== 'active' || ms() >= challenge.expiresAt) {
      store.challenges.delete(key);
      throw unauthorized();
    }
    return { key, challenge, admin };
  }

  const actorOf = (a: AdminRecord) => ({ type: 'admin' as const, id: a.id, label: a.name });
  const log = (
    admin: AdminRecord | null,
    action: string,
    outcome: 'success' | 'failure',
    ctx?: CallContext,
    extra: Pick<AuditInput, 'entityType' | 'entityId' | 'changes'> = {},
  ) =>
    audit({
      actor: admin ? actorOf(admin) : { type: 'admin', id: null, label: 'Unknown account' },
      action,
      outcome,
      ctx,
      ...extra,
    });

  function failMfa(
    key: string,
    attempts: number,
    admin: AdminRecord,
    action: string,
    ctx?: CallContext,
  ): never {
    log(admin, action, 'failure', ctx);
    if (attempts >= MAX_MFA_ATTEMPTS) store.challenges.delete(key);
    throw new BackendError(401, 'invalid_mfa_code');
  }

  const hasReauth = (session: SessionRecord) =>
    session.reauthUntil !== null && session.reauthUntil > ms();

  const sessionInfo = (s: SessionRecord, current: SessionRecord): SessionInfo => ({
    id: s.id,
    createdAt: iso(s.createdAt),
    lastSeenAt: iso(s.lastSeenAt),
    ...(s.userAgent ? { userAgent: s.userAgent } : {}),
    ...(s.ipPrefix ? { ipPrefix: s.ipPrefix } : {}),
    current: s.id === current.id,
  });

  /** Live sessions of one admin, newest activity first. */
  const liveSessionsOf = (adminId: string) =>
    [...store.sessions.values()]
      .filter((s) => s.kind === 'admin' && s.userId === adminId && !s.revoked)
      .filter((s) => {
        const idle = LIFETIMES.admin.idle;
        return ms() < s.absoluteExpiresAt && ms() - s.lastSeenAt < idle;
      })
      .sort((x, y) => y.lastSeenAt - x.lastSeenAt);

  const fieldError = (path: string, code: string) =>
    new BackendError(422, 'validation', { fields: [{ path, code, message: code }] });

  function recoveryCodes(): { codes: string[]; digests: string[] } {
    const codes = Array.from({ length: 10 }, () => {
      const bytes = random(10);
      const chars = [...bytes].map((b) => RECOVERY_ALPHABET[b % 32] ?? 'A').join('');
      return `${chars.slice(0, 5)}-${chars.slice(5)}`;
    });
    return { codes, digests: codes.map(digest) };
  }

  function openAdminSession(admin: AdminRecord, ctx?: CallContext) {
    admin.lastLoginAt = now().toISOString();
    return { ...openSession('admin', admin.id, ctx), admin: adminUser(admin) };
  }

  const adminAuth: AdminAuthApi = {
    async login(input, ctx) {
      const data = parseOr422(adminLoginRequestSchema, input);
      const email = data.email.toLowerCase();
      assertNotLimited(limitKeys('admin', email, ctx));
      const admin = adminByEmail(email);
      const ok = verifyPassword(data.password, admin?.passwordHash ?? DUMMY_HASH);
      if (!admin || !ok || admin.status !== 'active') {
        log(admin ?? null, 'admin.login', 'failure', ctx);
        throw invalidCredentials(recordFailure('admin', email, ctx));
      }
      store.failures.delete(`admin:email:${email}`);
      log(admin, 'admin.login', 'success', ctx);
      const mfaToken = newToken(random);
      const expiresAt = ms() + LIFETIMES.mfaChallenge;
      store.challenges.set(digest(mfaToken), {
        adminId: admin.id,
        expiresAt,
        attempts: 0,
        pendingSecret: null,
      });
      return { mfaToken, expiresAt: iso(expiresAt), enrolmentRequired: !admin.mfaEnrolled };
    },

    async mfaVerify(input, ctx) {
      const data = parseOr422(mfaVerifyRequestSchema, input);
      const { key, challenge, admin } = challengeFor(data.mfaToken);
      if (!admin.mfaEnrolled || !admin.totpSecret) throw new BackendError(403, 'forbidden');
      challenge.attempts += 1;
      const action = data.recoveryCode ? 'admin.mfa.recovery_code' : 'admin.mfa';
      if (data.recoveryCode) {
        const i = admin.recoveryCodeDigests.indexOf(digest(data.recoveryCode.toUpperCase()));
        if (i < 0) failMfa(key, challenge.attempts, admin, action, ctx);
        admin.recoveryCodeDigests.splice(i, 1);
      } else if (!isFixedCode(admin.id, data.code)) {
        const step = verifyTotp(admin.totpSecret, data.code ?? '', now());
        if (step === null || step <= admin.lastTotpStep)
          failMfa(key, challenge.attempts, admin, action, ctx);
        admin.lastTotpStep = step;
      }
      store.challenges.delete(key);
      log(admin, action, 'success', ctx);
      return openAdminSession(admin, ctx);
    },

    async mfaEnrolStart(mfaToken) {
      const { challenge, admin } = challengeFor(mfaToken);
      const tooLate = ms() - Date.parse(admin.createdAt) > LIFETIMES.enrolmentWindow;
      if (admin.mfaEnrolled || tooLate) throw new BackendError(403, 'forbidden');
      const secret = base32Encode(random(20));
      challenge.pendingSecret = secret;
      const label = encodeURIComponent(`himalayanstoriestrek:${admin.email}`).replace('%3A', ':');
      return {
        otpauthUri: `otpauth://totp/${label}?secret=${secret}&issuer=himalayanstoriestrek&algorithm=SHA1&digits=6&period=30`,
        secret,
      };
    },

    async mfaEnrolConfirm(input, ctx) {
      const data = parseOr422(mfaEnrolConfirmRequestSchema, input);
      const { key, challenge, admin } = challengeFor(data.mfaToken);
      if (admin.mfaEnrolled || !challenge.pendingSecret) throw new BackendError(403, 'forbidden');
      challenge.attempts += 1;
      const step = verifyTotp(challenge.pendingSecret, data.code, now());
      if (step === null) failMfa(key, challenge.attempts, admin, 'admin.mfa.enrol', ctx);
      const { codes, digests } = recoveryCodes();
      admin.totpSecret = challenge.pendingSecret;
      admin.mfaEnrolled = true;
      admin.lastTotpStep = step;
      admin.recoveryCodeDigests = digests;
      store.challenges.delete(key);
      log(admin, 'admin.mfa.enrol', 'success', ctx);
      return { ...openAdminSession(admin, ctx), recoveryCodes: codes };
    },

    async refresh(refreshToken) {
      return refresh(refreshToken, 'admin');
    },

    async logout(refreshToken, ctx) {
      const record = store.refresh.get(digest(refreshToken));
      const session = record ? store.sessions.get(record.sessionId) : undefined;
      logout(refreshToken, 'admin');
      const admin = session ? store.admins.get(session.userId) : undefined;
      if (admin) log(admin, 'admin.logout', 'success', ctx);
    },

    async me(accessToken): Promise<AdminMe> {
      const { session, admin } = requireAdmin(accessToken);
      return {
        ...adminUser(admin),
        idleExpiresAt: iso(
          Math.min(session.lastSeenAt + (LIFETIMES.admin.idle ?? 0), session.absoluteExpiresAt),
        ),
        absoluteExpiresAt: iso(session.absoluteExpiresAt),
        reauthUntil:
          session.reauthUntil && session.reauthUntil > ms() ? iso(session.reauthUntil) : null,
        recoveryCodesLeft: admin.recoveryCodeDigests.length,
      };
    },

    async reauth(accessToken, input, ctx) {
      const data = parseOr422(reauthRequestSchema, input);
      const { session, admin } = requireAdmin(accessToken);
      if (data.password !== undefined) {
        if (!verifyPassword(data.password, admin.passwordHash)) {
          log(admin, 'admin.reauth', 'failure', ctx);
          throw invalidCredentials(false);
        }
      } else if (!isFixedCode(admin.id, data.code)) {
        const step = admin.totpSecret ? verifyTotp(admin.totpSecret, data.code ?? '', now()) : null;
        if (step === null || step <= admin.lastTotpStep) {
          log(admin, 'admin.reauth', 'failure', ctx);
          throw new BackendError(401, 'invalid_mfa_code');
        }
        admin.lastTotpStep = step;
      }
      session.reauthUntil = ms() + LIFETIMES.reauth;
      session.reauthWith = data.password !== undefined ? 'password' : 'code';
      log(admin, 'admin.reauth', 'success', ctx);
      return { reauthUntil: iso(session.reauthUntil) };
    },

    async changePassword(accessToken, input, ctx) {
      const data = parseOr422(changePasswordRequestSchema, input);
      const { session, admin } = requireAdmin(accessToken);
      const scope = `admin-password:${admin.id}`;
      assertNotLimited([{ key: scope, max: RATE_LIMIT.maxPerAccount }]);
      if (!verifyPassword(data.currentPassword, admin.passwordHash)) {
        recent(scope).push(ms());
        log(admin, 'admin.password.change', 'failure', ctx);
        throw fieldError('currentPassword', 'incorrect');
      }
      if (verifyPassword(data.newPassword, admin.passwordHash)) {
        throw fieldError('newPassword', 'reused');
      }
      store.failures.delete(scope);
      admin.passwordHash = hashPassword(data.newPassword);
      for (const s of liveSessionsOf(admin.id)) if (s.id !== session.id) revoke(s);
      log(admin, 'admin.password.change', 'success', ctx);
    },

    async newRecoveryCodes(accessToken, ctx) {
      const { session, admin } = requireAdmin(accessToken);
      if (!hasReauth(session)) throw new BackendError(403, 'reauth_required');
      const { codes, digests } = recoveryCodes();
      admin.recoveryCodeDigests = digests;
      log(admin, 'admin.recovery_codes.new', 'success', ctx);
      return { recoveryCodes: codes };
    },

    async listSessions(accessToken) {
      const { session, admin } = requireAdmin(accessToken);
      return liveSessionsOf(admin.id).map((s) => sessionInfo(s, session));
    },

    async revokeSession(accessToken, id, ctx) {
      const { session, admin } = requireAdmin(accessToken);
      const target = liveSessionsOf(admin.id).find((s) => s.id === id);
      if (!target) throw new BackendError(404, 'not_found');
      if (target.id === session.id) throw new BackendError(409, 'invalid_state');
      revoke(target);
      log(admin, 'admin.session.revoke', 'success', ctx, { entityType: 'session', entityId: id });
    },

    async revokeOtherSessions(accessToken, ctx) {
      const { session, admin } = requireAdmin(accessToken);
      const others = liveSessionsOf(admin.id).filter((s) => s.id !== session.id);
      others.forEach(revoke);
      log(admin, 'admin.session.revoke_others', 'success', ctx, {
        changes: [{ path: 'sessionsSignedOut', from: null, to: others.length }],
      });
    },

    async mfaRotateStart(accessToken, ctx) {
      const { session, admin } = requireAdmin(accessToken);
      // A stolen session plus the password must not be enough to swap the second factor.
      if (!hasReauth(session) || session.reauthWith !== 'code') {
        throw new BackendError(403, 'reauth_required');
      }
      const secret = base32Encode(random(20));
      admin.pendingRotation = { secret, expiresAt: ms() + LIFETIMES.mfaRotation };
      log(admin, 'admin.mfa.rotate.start', 'success', ctx);
      const label = encodeURIComponent(`himalayanstoriestrek:${admin.email}`).replace('%3A', ':');
      return {
        otpauthUri: `otpauth://totp/${label}?secret=${secret}&issuer=himalayanstoriestrek&algorithm=SHA1&digits=6&period=30`,
        secret,
      };
    },

    async mfaRotateConfirm(accessToken, input, ctx) {
      const data = parseOr422(mfaRotateConfirmRequestSchema, input);
      const { admin } = requireAdmin(accessToken);
      const pending = admin.pendingRotation;
      if (!pending || ms() >= pending.expiresAt) {
        admin.pendingRotation = null;
        throw new BackendError(409, 'invalid_state');
      }
      const step = verifyTotp(pending.secret, data.code, now());
      if (step === null) {
        log(admin, 'admin.mfa.rotate.confirm', 'failure', ctx);
        throw fieldError('code', 'invalid');
      }
      admin.totpSecret = pending.secret;
      admin.lastTotpStep = step;
      admin.pendingRotation = null;
      log(admin, 'admin.mfa.rotate.confirm', 'success', ctx);
    },
  };

  /** For every admin call: a live superadmin session, else 401/403. */
  function requireAdmin(accessToken: string): { session: SessionRecord; admin: AdminRecord } {
    const session = sessionFor(accessToken, 'admin');
    const admin = store.admins.get(session.userId);
    if (!admin || admin.status !== 'active') throw unauthorized();
    return { session, admin };
  }

  /** For every visitor call: a live session of an active visitor, else 401. */
  function requireVisitor(accessToken: string): VisitorRecord {
    const session = sessionFor(accessToken, 'visitor');
    const visitor = store.visitors.get(session.userId);
    if (!visitor || visitor.status !== 'active') throw unauthorized();
    return visitor;
  }

  /** Ends every session of one user (a disabled visitor is signed out everywhere). */
  function revokeSessionsOf(kind: SessionKind, userId: string): void {
    for (const s of store.sessions.values()) {
      if (s.kind === kind && s.userId === userId) revoke(s);
    }
  }

  return { visitorAuth, adminAuth, requireAdmin, requireVisitor, revokeSessionsOf };
}
