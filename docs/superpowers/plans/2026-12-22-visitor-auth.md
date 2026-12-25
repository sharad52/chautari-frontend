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
3. **Session island**: `GET /api/session` (DTO `{ signedIn, displayName?, initials? }`, `no-store`; `showAdminLink` removed 2026-12-25, see the header line), `refreshInPlace(kind)`; refresh failure redirects add `reason=expired`. Tests for both.
4. **Pages and forms**: `/login`, `/signup`, `/signup/check-email`, `/verify-email`, `/forgot-password`, `/reset-password`, `/account`; client forms with a countdown for 429 (component test with fake timers).
5. **Header**: `AccountMenu` (signed out and no JS: a Log in link straight to `/login`; signed in: initials, My account, My bookings, Log out). _Changed 2026-12-25:_ the signed-out menu with Log in and Create account was removed as redundant (the login page links to signup); the Staff login link moved to the login page, shown only with `SHOW_ADMIN_LOGIN_LINK`.
6. **E2E** at 375px and 1280px: log in and out, wrong password keeps the email, rate limit shows the wait, expired session goes to login with a notice, malicious `returnTo` stays on the site, signup and forgot-password answers. Then the full phase check.

## Found while building (and fixed, with tests)

- **`__Host-` cookies could not be deleted.** `cookies().delete(name)` sends `Max-Age=0` without `Secure`, which browsers ignore for `__Host-` names, so logout and refused refreshes left the cookies in place in production. `clearSession` and `clearMfaPending` now expire the cookie with the attributes it was set with.
- **`instanceof BackendError` failed across bundles.** `getApi()` is shared through `globalThis`, so an error thrown by the page bundle's copy of the class was not recognised by the route-handler bundle (a refused refresh became a 500). `isBackendError` now checks a `Symbol.for` brand; never use `instanceof BackendError`.
- Verify and reset tokens are read from the URL fragment in the browser (architecture doc §10) and the two pages send `Referrer-Policy: no-referrer` (set in Proxy).
- Below 352px (`xs` breakpoint token) the header shows the brand mark without the wordmark, so the account and menu buttons keep 44px targets at 320px.

## Not covered yet

- No "Required" marker on fields (every field on these forms is required); no automated axe scan (no `@axe-core/playwright` in the project).
- The emailed links themselves are built by the backend; the mock only records tokens in its outbox, so the verify and reset success paths are covered by unit tests, not e2e.
- The client IP comes from `X-Forwarded-For`; production must put the app behind a proxy that overwrites that header (backend-security-requirements, next phase).
