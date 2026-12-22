# Visitor authentication: implementation plan

**Goal:** Visitors can sign up, confirm their email, log in, reset a password and log out; the header shows a Login menu or their avatar menu.

**Spec:** `docs/architecture/auth-and-admin.md` §3–§6 (approved), `CLAUDE.md`. Builds on the foundation (`docs/superpowers/plans/2026-12-22-foundation.md`).

**Architecture:** Forms are Server Actions used through `useActionState`, so they work without JavaScript. The core logic lives in `src/server/auth/visitor-forms.ts` (tested with mocked `next/headers`, `next/navigation` and API); `src/app/(auth)/actions.ts` is a thin `'use server'` wrapper. Cookies are set only in actions and Route Handlers. The header stays static: a client island asks `GET /api/session`, which may rotate an expired access token itself.

## Global constraints

- Every action: `assertSameOrigin()` first, Zod on the server, generic errors ("Email or password is incorrect"), never say whether an email exists.
- Keep the email after an error, never send the password back.
- `returnTo` only through `safeReturnTo(…, '/account')`, checked again in the action.
- 429: show the wait from `retryAfter`; the submit button stays disabled until it ends. Pending: button disabled and labelled as working.
- No token, email or phone in URLs or logs. Pages in these areas render per request (nonce CSP).
- All text in `src/i18n/en.ts` (`auth`, `account`). Astryx `TextInput`, `Button`, `Banner`, `CheckboxInput`, `DropdownMenu`.

## Tasks

1. **Copy and form helpers**: `auth` and `account` in `en.ts`; `src/lib/countries.ts` (ISO codes, names from `Intl.DisplayNames`); `FormState` types in `src/lib/auth-forms.ts`.
2. **Form logic (test first)**: `visitor-forms.ts` with `login`, `signup`, `resendVerification`, `forgotPassword`, `resetPassword`, `verifyEmail`, `logout`. Tests: success sets both cookies and redirects to a safe `returnTo`; wrong password and unknown email give the same `invalid_credentials`; 429 gives `retryAfter`; invalid fields give field codes; `//evil.example` goes to `/account`; no Origin gives `forbidden`; signup with a known email answers like a new one; forgot-password the same for unknown emails; reset with mismatched passwords; logout clears cookies even if the backend fails.
3. **Session island**: `GET /api/session` (DTO `{ signedIn, displayName?, initials?, showAdminLink }`, `no-store`), `refreshInPlace(kind)`; refresh failure redirects add `reason=expired`. Tests for both.
4. **Pages and forms**: `/login`, `/signup`, `/signup/check-email`, `/verify-email`, `/forgot-password`, `/reset-password`, `/account`; client forms with a countdown for 429 (component test with fake timers).
5. **Header**: `AccountMenu` (no JS: a Log in link; signed out: Log in, Create account, Staff login if `SHOW_ADMIN_LOGIN_LINK`; signed in: initials, My account, Log out).
6. **E2E** at 375px and 1280px: log in and out, wrong password keeps the email, rate limit shows the wait, expired session goes to login with a notice, malicious `returnTo` stays on the site, signup and forgot-password answers. Then the full phase check.
