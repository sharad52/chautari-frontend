# Phase (h): audit log, My security, security review and backend handoff

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Build the last two admin screens (Audit log, My security), review
the whole frontend for security and fix what the review finds, and give the
backend team one checklist to build against.

**Architecture:** Same layers as before. Pages and Server Actions call
`getApi()` from server code only; the mock backend gains an append-only audit
log and the self-service security calls, so every screen works in review
without the real backend. The review and handoff are documents plus tests
that keep them true.

**Tech stack:** Next.js 16.5 App Router, React 19.3, TypeScript strict, Zod 4,
Tailwind 4 tokens, Astryx wrappers, Vitest 5, Playwright.

**Spec:** the four parts approved on 2026-12-23 ("all four, approved with your
recommendations"): Audit log, My security (change password, new
authenticator, sessions), security review with fixes, backend handoff.
Background: `docs/architecture/auth-and-admin.md` §7 (AuditLog), §8–9,
`docs/api/backend-security-requirements.md` §5, §6, §9.

## Global constraints

- Every page, Server Action and Route Handler checks the session and the
  superadmin role on the server (`requireSuperadmin`); actions check the
  Origin first (`assertSameOrigin`) and validate input with Zod.
- No token, password, TOTP secret or recovery code in logs, URLs, props
  other than the one-time display, or client storage.
- Audit data shows the IP prefix only, never the full IP.
- Text through `src/i18n`; colours only from `@theme` tokens; no `any`,
  `@ts-ignore` or disabled lint rules.
- Every screen: loading, empty, error and success states, keyboard use,
  phone layout.
- Controls the backend must enforce are marked in
  `backend-security-requirements.md`; the frontend never presents its own
  checks as the security.
- One commit per task, each after lint, typecheck, unit tests and build; e2e
  for the pages the task changes.

## Decisions (recommendations; approve or change)

| #   | Decision            | Recommendation                                                                                                                                                                                                                                                                                                                                                 |
| --- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H1  | Audit log address   | `/admin/audit` (the menu already links there) and `/admin/audit/[id]`. Read only: no edit, delete or export.                                                                                                                                                                                                                                                   |
| H2  | Audit list          | Columns: when, who, action, item, result. Filters: who (admin, visitor, system), item type, result, date from/to (Nepal dates), search. Newest first. Failures carry a "Failed" badge with text, not colour alone.                                                                                                                                             |
| H3  | Who                 | The backend adds `actor.label` (the admin's name, "Visitor", or "System") so the list never needs a second lookup and never shows a visitor's email. Contract change.                                                                                                                                                                                          |
| H4  | Audit detail        | When, who, action, result, item (link if it still exists), request id, IP prefix, browser, and a "What changed" table (field, before, after). Values the backend redacted show "Hidden".                                                                                                                                                                       |
| H5  | Mock audit entries  | The mock records the events §9 lists (logins and failures, MFA, re-auth, logout, session sign-outs, password and authenticator changes, content create/update/publish/delete, settings, media, booking status, visitor disable), so review has real entries.                                                                                                   |
| H6  | My security address | `/admin/security`, three sections: Password, Authenticator app and recovery codes, Sessions.                                                                                                                                                                                                                                                                   |
| H7  | Change password     | Current password, new password, repeat. Same rules as admin passwords today. The current password is the re-auth. The other sessions are signed out; this one stays.                                                                                                                                                                                           |
| H8  | New authenticator   | "Move to a new authenticator app": re-auth with a code from the current app, scan the new QR (or type the key), confirm with a code from the new app. The old app stops working at once. New endpoints `POST /admin/auth/mfa/rotate` and `POST /admin/auth/mfa/rotate/confirm`. A lost phone stays a recovery code plus the backend `admin:reset-mfa` command. |
| H9  | Recovery codes      | "Make new codes" needs re-auth; the 10 codes are shown once with Copy and "Download as text" (made in the browser, never stored); the old codes stop working. The page shows how many are left: new `AdminMe.recoveryCodesLeft`. Contract change.                                                                                                              |
| H10 | Sessions            | Table: device (browser and system, worked out on the server from the user agent), IP prefix, started, last active, "This device". "Sign out" per other session and "Sign out all other sessions" (new endpoint `POST /admin/auth/sessions/revoke-others`). No re-auth to sign out: it only takes access away. The current session is signed out with Log out.  |
| H11 | Security review     | A full pass over `src/` against `CLAUDE.md`, the OWASP Top 10 and the ASVS L2 items that apply to a BFF. Output `docs/security/review-2026-12-23.md`: each finding with severity, where, fix and the test that proves it. Fixes go in the same task. Backend-only items go to `backend-security-requirements.md`. `npm audit` results included.                |
| H12 | Guard tests         | Tests that keep the review true: every `actions.ts` / `route.ts` under `src/app` calls the session check and (for mutations) the Origin check; no `NEXT_PUBLIC_` secret names; no `dangerouslySetInnerHTML` outside the JSON-LD helper; every redirect target goes through the safe-return check.                                                              |
| H13 | Backend handoff     | `docs/handoff/backend-handoff.md`: how the frontend calls the backend (BFF key, tokens, idempotency, errors), a checklist per endpoint (method, path, auth, request, answers, error codes, the Must rules), mock-only behaviour to drop, env vars, and the switch-over steps. Plus a drift test: every path the HTTP client calls exists in `openapi.yaml`.    |
| H14 | Commits and stop    | One commit per task; then stop with the checks and a proof table.                                                                                                                                                                                                                                                                                              |

## Review focus

1. An expired or revoked session opening `/admin/audit` or `/admin/security`
   → login, never a blank or crashing page.
2. A wrong current password, or a new password equal to the old one → a field
   error, no session change.
3. Starting a new authenticator and leaving half way → the old app still
   works; a stale rotation cannot be confirmed later.
4. Recovery codes after a reload or Back → not shown again.
5. Signing out the session you are using from another tab → this tab goes to
   login on its next request.

---

### Task 1: API layer and mock backend

**Files:** `src/lib/schemas/*` (AuditLog, AuditLogPage, SessionInfo,
ChangePasswordRequest, RecoveryCodes, MfaRotation; `AdminMe.recoveryCodesLeft`),
`src/server/api/types.ts` (`AdminAuditApi`; `AdminAuthApi` gains
`changePassword`, `newRecoveryCodes`, `listSessions`, `revokeSession`,
`revokeOtherSessions`, `mfaRotateStart`, `mfaRotateConfirm`),
`src/server/api/http/index.ts`, `src/server/api/mock/{audit.ts,auth.ts,collection.ts,bookings.ts,index.ts}`,
`docs/api/openapi.yaml` (H3, H8, H9, H10 changes), tests beside each.

- [ ] Tests first: `mock/audit.test.ts` (append only; IP prefix /24 and /48;
      secrets and personal fields redacted; filters and paging; 404 for an
      unknown id), `mock/auth.test.ts` additions (password change needs the
      right current password, revokes other sessions, keeps this one; new
      codes need re-auth and replace the old; rotation needs re-auth, the
      old secret works until confirm, a rotation expires after 10 minutes;
      revoke-others keeps the current session), `http.test.ts` paths.
- [ ] Implement; run the tests; commit.

### Task 2: Audit log screens

**Files:** `src/server/admin/audit.ts` (+ test: list spec, date window in
Nepal time, DTO without raw IP), `src/app/admin/(panel)/audit/{page.tsx,[id]/page.tsx}`,
`src/i18n/en.ts`, `e2e/admin-audit.spec.ts`.

- [ ] e2e: a failed login then a success appear with "Failed" and the admin
      name; a publish shows its "What changed" row; filters by result and
      date; the detail shows an IP prefix and no full IP; no edit or delete
      controls.
- [ ] Build on `AdminList`; commit.

### Task 3: My security

**Files:** `src/server/admin/security.ts` (+ test: each action's origin,
session, Zod and error mapping; user-agent summary), `src/app/admin/(panel)/security/{page.tsx,actions.ts}`,
`src/components/admin/security/{PasswordForm,AuthenticatorRotation,RecoveryCodes,SessionList}.tsx`,
`e2e/admin-security.spec.ts`.

- [ ] e2e: change the password (wrong current refused; a second browser's
      session is signed out; the new password logs in); new recovery codes
      shown once and gone after reload; move to a new authenticator (old
      code refused after confirm); sign out one session and all others.
- [ ] Build; commit.

### Task 4: Security review and fixes

**Files:** `docs/security/review-2026-12-23.md`, `src/security/guards.test.ts`
(H12), fixes wherever found, `docs/api/backend-security-requirements.md`.

- [ ] Run the review (H11) and the guard tests; fix every finding the
      frontend owns, each with a test; record the rest for the backend.
- [ ] Commit.

### Task 5: Backend handoff and phase proof

**Files:** `docs/handoff/backend-handoff.md`, `src/server/api/http/contract.test.ts`
(drift test), `docs/architecture/security-proof.md` (proof table for this phase).

- [ ] Write the handoff and the drift test; run every check and all e2e
      batches; commit; stop with the report.
