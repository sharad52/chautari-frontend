# Superadmin login: implementation plan

**Goal:** The site owner signs in at `/admin/login` with a password and a TOTP code (or a recovery code), enrols MFA on first login, is warned before the idle timeout, and confirms again before sensitive actions. Visitors never get anything from `/admin`.

**Spec:** `docs/architecture/auth-and-admin.md` §3 (Superadmin routes), §5 (sessions, admin login, MFA, enrolment), §6.2, §10, §14 Q2; `CLAUDE.md`.

**Architecture:** Same pattern as visitor auth. Logic in `src/server/auth/admin-forms.ts` (tested against the in-memory mock), thin `'use server'` wrappers, client forms with `useActionState`. The admin area gets its own frame: public pages move into a `(site)` route group that owns the public header and footer, so `/admin` renders none of them.

## Global constraints

- No admin signup or reset link anywhere. The login page says "Access is provided by the system administrator."
- Generic errors ("Those details didn't work."); 429 shows a countdown; the CAPTCHA slot appears only when the backend answers `captchaRequired: true`. Attempt counting, lockout and CAPTCHA checks are the backend's job and are listed in `docs/api/backend-security-requirements.md`, not presented as client security.
- A password alone gives only the 5-minute pending-MFA cookie, which opens only `/admin/login/verify` or `/admin/login/enrol`.
- Every admin page, layout and action calls the guard; actions also check Origin. Admin actions refresh an expired access token inline and retry once.
- Idle: warn at 13 min, sign out at 15; absolute 8 h. The server decides; the client timer only follows `idleExpiresAt` and `absoluteExpiresAt` from `GET /admin/auth/me`, shared between tabs with `BroadcastChannel`.
- Re-auth: sensitive actions call `requireRecentReauth()`; without a fresh `reauthUntil` they answer `reauth_required` and the client shows the re-auth dialog.
- Recovery codes are shown once, from the action's answer, never in a URL, cookie or log.
- The QR code is drawn on our server from the `otpauth://` URI (`qrcode` package, matrix only, rendered as our own SVG). The secret never goes to a third-party QR service.
- `/admin` is noindex and no-store (Proxy and metadata); `robots.txt` names no admin path.

## Tasks

1. **Frame:** move public routes into `src/app/(site)/` with a layout holding Header, main and Footer (`SiteFrame`, also used by the root `not-found`). Root layout keeps html, fonts, Providers and the skip link. URLs do not change.
2. **Mock accounts for tests:** `MOCK_ADMIN_EMAIL` may list several emails (same password and secret; replay protection is per account, so parallel e2e tests do not collide); `MOCK_ADMIN_ENROL_EMAILS` adds admins who still have to enrol.
3. **Admin form logic (test first):** `login`, `verifyMfa`, `confirmEnrolment`, `logout`, `keepAlive`, `reauth`, plus `withAdminSession` and `requireRecentReauth`. Tests: password only gives the pending cookie and the right next step; wrong code, expired step and too many tries; enrolment returns ten recovery codes once and opens the session; a visitor session, a pending-MFA cookie or no cookie get `unauthorized` from every admin action; missing Origin is refused; logout clears cookies even when the backend fails; outside `returnTo` stays inside `/admin`.
4. **Pages:** `/admin/login`, `/admin/login/verify` (code with paste support, `?method=recovery` for a recovery code, works without JavaScript), `/admin/login/enrol` (QR, manual key, confirm, recovery codes once), and a guarded `/admin` placeholder (dashboard comes in the shell phase) with the admin top bar, idle timer and logout.
5. **Client pieces:** `SessionTimer` (warning dialog, countdown, stay signed in, sign out at the deadline) and `ReauthDialog`, with fake-timer tests.
6. **E2E** at 375px and 1280px: full login with TOTP, wrong password and wrong code, rate limit countdown, enrolment, recovery code, a visitor session on `/admin`, skipped MFA, expired session, noindex and no-store headers, no admin path in `robots.txt`.
7. **Docs:** `docs/api/backend-security-requirements.md`. Then the full phase check.

## Findings during the build

- At the deadline the client timer asks the server (`keepAlive`) a few seconds after the time runs out, instead of logging out on its own: activity in another tab, or a clock that is wrong, would otherwise end a live session. The countdown corrects for the device clock using the server's `checkedAt`.
- TOTP replay protection is per account, so e2e tests each use their own admin (`MOCK_ADMIN_EXTRA_EMAILS`); a retried test waits for the next 30-second code instead of reusing one.
- A freshly started production server takes seconds for the first request to each route. `e2e/global-setup.ts` loads the routes once before the tests, which removed three visitor-login timeouts that only `retries: 1` had been hiding.
- Unit tests that pass alone timed out at 5 s when the whole suite ran under WSL; `testTimeout` is now 15 s.
- CAPTCHA: only the slot and the `captchaRequired` flag exist. No provider is chosen; the slot says so, and the backend must verify tokens (see the requirements doc).
