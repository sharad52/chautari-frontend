# Auth and admin: architecture

Status: **approved** (2026-12-22), with every recommendation in §14 accepted.
The REST contract is in
[`docs/api/openapi.yaml`](../api/openapi.yaml); the content inventory is in
[content-audit.md](content-audit.md). The rules in `CLAUDE.md` apply to
everything here.

This version already folds in the decisions from your later requests
(visitor auth, admin login, admin shell, modules, booking and payment):
cookie paths, admin timeouts, MFA enrolment, the navbar login menu, quotes
with expiry, payment confirmation, fixed homepage sections and the extra
entity fields. Those are marked _(your decision)_ where they replaced one of
my recommendations.

## 1. Intent

himalayanstoriestrek shows treks, guides and packages from sample data in
code. We are adding:

- **Visitor accounts**: sign up, log in, reset a password, see and cancel
  their own bookings, and book and pay for a trek.
- **A superadmin** who logs in with a password and a TOTP code and runs the
  site from `/admin`, built for a non-technical owner.
- **Dynamic content**: every item in the content audit comes from the
  backend, with draft and published states.

The frontend is built first, against a mock backend that runs **on the
Next.js server** and follows this contract. chautari-backend implements the
same contract later.

### Goals

- One trust boundary: the browser talks only to our Next.js server; only the
  Next.js server talks to the backend.
- Visitor and superadmin sessions are fully separate. A visitor session can
  never open an admin page, read admin data or call an admin action.
- Admin edits appear on the public site within seconds, without a rebuild.
- Prices and totals are always worked out on the server.
- The public site keeps its current design and URLs.

### Non-goals (this phase)

- Building chautari-backend. We write its contract, its security
  requirements and a mock of it.
- More than one admin role. There is one role, `superadmin`.
- Social login, passkeys, multiple languages, agency self-service.
- Choosing a payment provider. Payments go through a provider-neutral
  adapter; the mock imitates a hosted checkout.
- A free-form page builder. The homepage has a fixed set of sections.

### Anti-goals (a failure even if it works)

- A token readable by JavaScript, or a backend URL in the browser bundle.
- An admin page or action protected only by Proxy or by client code.
- Admin content or data in the HTML or RSC payload sent to a non-admin.
- Public pages turned dynamic just to show who is logged in.
- A superadmin signup page or endpoint, or any self-service admin password
  reset.
- Client-side attempt counters presented as security.
- A redirect from the payment provider treated as proof of payment.

## 2. Approaches considered

**A. Backend-for-frontend with backend tokens in httpOnly cookies (chosen).**
The backend issues an access token and a rotating refresh token. The Next.js
server keeps both in httpOnly cookies and sends the access token as a Bearer
header on server-to-server calls. Refresh happens in a Route Handler, because
cookies can only be set in Server Functions and Route Handlers, not while a
Server Component renders. Simple, revocable on the backend, and Next.js never
needs to understand the tokens.

**B. A Next.js-sealed session cookie** (backend tokens encrypted into one
cookie with a Next.js secret). Hides the tokens from anyone reading cookies,
but a stolen cookie is just as usable, and it adds a secret and key rotation
to the frontend. Little gain over A.

**C. Refresh inside Proxy.** Saves a redirect every 15 minutes, but breaks
the rule that Proxy only redirects, and calls the backend on every
prefetch. Rejected.

## 3. Route map

Existing URLs stay as they are. The root layout is split into route groups
(no URL changes) so the admin panel gets its own shell:

```
src/app/
  (site)/              header + footer: all public and visitor pages
  admin/               admin shell, own layout, no public header
  auth/refresh/        Route Handler: visitor token refresh
  api/session/         Route Handler: who is signed in, for the header
  payments/return/     Route Handler: payment provider return
```

### Public (no session; static or ISR)

| Route                                   | Notes                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------ |
| `/`                                     | Home, built from the homepage sections                                   |
| `/destinations`, `/destinations/[slug]` |                                                                          |
| `/packages`, `/packages/[slug]`         | "Book" links to `/booking/[slug]`                                        |
| `/guides`, `/guides/[slug]`             |                                                                          |
| `/when-to-go`                           |                                                                          |
| `/contact`                              | Details from SiteSettings                                                |
| `/[pageSlug]`                           | **New.** CMS pages (about, terms, privacy). Reserved slugs below         |
| `/packages/[slug]/book`                 | 308 redirect to `/booking/[slug]` _(your decision: booking needs login)_ |
| `/bookings/lookup`                      | 308 redirect to `/account/bookings`                                      |
| `/sitemap.xml`, `/robots.txt`           | From `/public/sitemap`. `robots.txt` does **not** list admin paths       |

Public pages never read cookies, so they stay static. The header's login
area is a small client island that calls `GET /api/session` (our Route
Handler, `no-store`). It shows the **Log in** button when signed out and the
**avatar menu** when a visitor is signed in.

- **Log in** (signed out, and without JavaScript): a plain link straight to
  `/login` (with `returnTo` for the current page). There is no menu: the
  login page already offers "New here? Create an account". Changed
  2026-12-25; it used to open a menu with Log in and Create an account,
  which repeated the login page and cost a click.
- **Staff link**: only when the server flag `SHOW_ADMIN_LOGIN_LINK=true`, the
  login page shows "Site owner? Superadmin login" under the signup link. The
  login page reads the flag on the server, so it never needs a `NEXT_PUBLIC_`
  variable and `/api/session` no longer carries it.
- **Avatar menu** (visitor): My bookings, Profile, Log out (a POST form).

### Visitor

| Route                                 | Session                        | Notes                                                                                    |
| ------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------- |
| `/login`                              | none                           | `?returnTo=` validated (§10)                                                             |
| `/signup`                             | none                           | Always ends at "check your email"                                                        |
| `/signup/check-email`                 | none                           | **Added.** The "check your email" screen, shared by signup, resend and forgot-password   |
| `/verify-email`                       | none                           | **Added.** Token in the URL fragment                                                     |
| `/forgot-password`                    | none                           | Always ends at "check your email"                                                        |
| `/reset-password`                     | none                           | Token in the URL fragment                                                                |
| `/account`                            | visitor                        | Profile, change password, log out everywhere, delete account                             |
| `/account/bookings`                   | visitor                        | Own bookings, paginated                                                                  |
| `/account/bookings/[bookingNumber]`   | visitor                        | **Added.** Detail, payment status, cancellation request. 404 if not theirs               |
| `/booking/[packageSlug]`              | visitor                        | Steps: date and group size → travellers → review (server quote) → payment                |
| `/booking/[packageSlug]/confirmation` | visitor                        | **Added.** "Confirming payment" until the server reports it verified                     |
| `/payments/return`                    | none (Route Handler)           | **Added.** Provider returns here; records the return, then redirects to the confirmation |
| `/auth/refresh`                       | refresh cookie (Route Handler) | Rotates visitor tokens, then redirects back                                              |
| `/api/session`                        | optional (Route Handler)       | `{ signedIn, name, initials, showAdminLoginLink }`                                       |

A signed-in visitor who opens `/login` or `/signup` goes to `/account`.
A signed-out visitor who presses "Book" goes to
`/login?returnTo=/booking/<slug>` and comes back to that package.

### Superadmin (dynamic, `noindex`, `Cache-Control: no-store`)

| Route                                                               | Session                                                   |
| ------------------------------------------------------------------- | --------------------------------------------------------- |
| `/admin/login`                                                      | none                                                      |
| `/admin/login/verify`                                               | pending-MFA cookie                                        |
| `/admin/login/enrol`                                                | pending-MFA cookie, enrolment allowed _(your decision)_   |
| `/admin/auth/refresh`                                               | admin refresh cookie (Route Handler)                      |
| `/admin`                                                            | admin: dashboard                                          |
| `/admin/destinations`, `/new`, `/[id]`                              | admin                                                     |
| `/admin/routes`, `/new`, `/[id]`                                    | admin                                                     |
| `/admin/guides`, `/new`, `/[id]`                                    | admin                                                     |
| `/admin/packages`, `/new`, `/[id]` (dates are a section of `/[id]`) | admin                                                     |
| `/admin/bookings`, `/[id]`                                          | admin                                                     |
| `/admin/payments`, `/[id]`                                          | admin (read only)                                         |
| `/admin/visitors`, `/[id]`                                          | admin (minimal personal data)                             |
| `/admin/homepage`                                                   | admin                                                     |
| `/admin/pages`, `/new`, `/[id]`                                     | admin                                                     |
| `/admin/faqs`, `/new`, `/[id]`                                      | admin                                                     |
| `/admin/testimonials`, `/new`, `/[id]`                              | admin                                                     |
| `/admin/media`                                                      | admin                                                     |
| `/admin/settings`                                                   | admin                                                     |
| `/admin/audit-log`                                                  | admin                                                     |
| `/admin/security`                                                   | admin: password, recovery codes, sessions ("My security") |
| `/admin/preview/[type]/[id]`                                        | admin: a draft rendered with the public components        |

Regions are edited inside Site settings (a short list), not as a module.

There is **no** `/admin/signup` and **no** admin forgot-password page. The
login page says "Access is provided by the system administrator." Superadmins
are created only by a backend CLI command that asks for the password at a
hidden prompt (never as an argument). The CLI also resets a password and
resets MFA.

### Reserved slugs

`/[pageSlug]` cannot use a slug taken by a route: `admin`, `account`, `api`,
`auth`, `booking`, `bookings`, `contact`, `destinations`, `forgot-password`,
`guides`, `login`, `packages`, `payments`, `reset-password`, `signup`,
`verify-email`, `when-to-go`, plus `_next`, `robots.txt`, `sitemap.xml`,
`icon.svg`, `opengraph-image`. The backend rejects them with 422.

## 4. Server layers in Next.js

```
src/lib/schemas/             Zod schemas for every entity and request (shared; types inferred)
src/server/                  every file starts with import 'server-only'
  env.ts                     server env (Zod): API_MODE, BACKEND_URL, BFF_API_KEY, CSRF_SECRET,
                             SHOW_ADMIN_LOGIN_LINK, MEDIA_HOST, MOCK_* (mock only)
  api/types.ts               the one BackendApi interface
  api/http/                  REST client: base URL, BFF key, X-Request-Id, X-Client-IP,
                             timeout, Zod-parsed responses, problem+json → BackendError
  api/mock/                  in-memory implementation of the same interface, seeded
                             from today's content; CRUD, pagination, 401/403/422/429/500
  api/index.ts               getApi(): picks the implementation; pages never know which
  session/cookies.ts         names, options, set and clear
  session/visitor.ts         getVisitorSession, requireVisitor
  session/admin.ts           getAdminSession, requireSuperadmin, requireRecentReauth
  security/csrf.ts           Origin check, CSRF tokens for custom Route Handlers
  security/return-to.ts      safe internal-path check
  dal/                       reads for pages; protected reads call require*() first
  actions/                   Server Actions; each calls require*(), checks Origin,
                             validates with Zod
src/proxy.ts                 optimistic redirects and security headers only
src/instrumentation.ts       loads server env at startup, so a bad config stops the server
```

- `API_MODE` is `mock` or `http`. In production (`NODE_ENV=production`) the
  server refuses to start in mock mode unless `ALLOW_MOCK_API=true` is set,
  which only local builds and the e2e config set. A real deployment never
  sets it.
- `NEXT_PUBLIC_API_MODE` and `NEXT_PUBLIC_API_BASE_URL` are removed. The
  only `NEXT_PUBLIC_` values left are the site URL and the map tile URL.
- The backend accepts calls only with the `X-BFF-Key` header and has CORS
  turned off, so a browser cannot call it even if it learns the URL.
- Next.js forwards the visitor's IP in `X-Client-IP`. The backend trusts it
  only from callers with a valid BFF key, and uses it for rate limits.
- Mock credentials (a visitor and a superadmin, with a TOTP secret) come only
  from `.env.local`. `.env.example` has empty placeholders. With no mock
  credentials set, nobody can log in to the mock.
- Server code passes the client only the fields a screen needs (DTOs).

### Caching and revalidation

- Public reads are cached with tags such as `destinations`,
  `destination:<slug>`, `packages`, `package:<slug>`, `homepage`,
  `settings`, `pages`, `faqs`, `testimonials`.
- Each admin Server Action calls `updateTag` for what it changed, so the
  admin sees the change at once and public pages refresh on their next
  request.
- Seat counts change without an admin edit. Public pages show seats as a
  guide; the booking steps read live availability (`no-store`), and the
  backend checks again when the booking is created. See Q6.
- `generateStaticParams` reads `/public/sitemap`. If the backend is down at
  build time, it returns an empty list and pages render on demand.

### Media

Uploads go browser → `POST /admin/media/upload` (a Route Handler with a CSRF
token) → backend. The handler checks the admin session, a 10 MB limit and
the file type (JPEG, PNG, WebP, AVIF; no SVG) before streaming to the
backend. Checking the real content (magic bytes, re-encoding) is a backend
requirement. Images are served from `MEDIA_HOST`, added to
`images.remotePatterns`.

The CSRF token for an upload comes from a Server Action
(`getUploadToken()`), fetched just before each upload because it is bound
to the admin access cookie, which rotates. In mock mode only, uploaded bytes
stay in memory and are served by `GET /mock-media/{id}` with `nosniff` and a
`default-src 'none'; sandbox` CSP; that route answers 404 in `http` mode.

## 5. Sessions

### Two separate sessions

|                    | Visitor                                                                                 | Superadmin                                                     |
| ------------------ | --------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Backend endpoints  | `/api/v1/auth/*`                                                                        | `/api/v1/admin/auth/*`                                         |
| Token audience     | `visitor`                                                                               | `admin`                                                        |
| Access cookie      | `__Host-hst_v_at`                                                                       | `__Host-hst_a_at`                                              |
| Access lifetime    | 15 min                                                                                  | 5 min                                                          |
| Refresh cookie     | `__Host-hst_v_rt`                                                                       | `__Host-hst_a_rt`                                              |
| Session lifetime   | 30 days sliding, 90 days absolute                                                       | **15 min idle, 8 h absolute** _(your decision)_                |
| Pending-MFA cookie | none                                                                                    | `__Host-hst_a_mfa`, 5 min, grants nothing but the MFA step     |
| SameSite           | `Lax`, so the session survives the return from the payment provider and links in emails | `Strict`                                                       |
| Re-auth            | none                                                                                    | password or TOTP again before destructive or sensitive actions |

All cookies are `HttpOnly`, `Secure` and `Path=/`, with the `__Host-` prefix
in production _(your decision)_. In local development over
`http://localhost` the prefix is dropped (Safari rejects `Secure` cookies on
plain http). Cookie values are opaque tokens; Next.js never decodes them. In
the mock they are random 32-byte ids. Each cookie's `Max-Age` matches the
token, so a missing access cookie means "refresh".

### Why a visitor can never open `/admin`

1. **Cookies:** admin cookies have different names. The admin code never
   reads visitor cookies.
2. **Proxy:** `/admin/*` without an admin cookie redirects to
   `/admin/login`. This is only a shortcut.
3. **Guard:** the admin layout, every admin page, Server Action and Route
   Handler calls `requireSuperadmin()`, which asks the backend
   (`GET /admin/auth/me`). Without a valid superadmin session nothing below
   it renders: the response is a redirect with no admin HTML or RSC data.
4. **Backend:** every `/api/v1/admin/*` endpoint needs a token with audience
   `admin` and role `superadmin`. A visitor token gets **403**.
5. **Tests:** a visitor session on `/admin`, a skipped MFA step, an expired
   admin session, and direct Server Action calls without a session must all
   fail.

### Admin login, MFA and enrolment

- A correct password creates only a **pending-MFA** state (a 5-minute token
  in `__Host-hst_a_mfa`). It opens `/admin/login/verify` or, on first login,
  `/admin/login/enrol`, and nothing else.
- **Verify:** a 6-digit TOTP code (paste supported) or a recovery code.
- **Enrol** (first login): QR code, manual key, confirm with a code, then the
  recovery codes are shown once. See Q2 for the risk this adds.
- **Idle timeout:** the server ends the session after 15 minutes without a
  request. The client warns at 13 minutes ("Stay signed in?") and leaves at 15. The client timer is only a convenience; the server decides.
- **CAPTCHA:** the forms have a slot that appears only when the backend's
  error says `captchaRequired: true`.
- Errors are generic ("Those details didn't work"). A 429 shows a countdown
  from `Retry-After`. Counting attempts is the backend's job.

### Refresh rules

- Refresh tokens rotate on every use. Reusing an old one revokes the whole
  family (all tokens of that login), except within a 30-second grace window
  where the previous token returns the same new pair, so two tabs can
  refresh at once.
- Server Components cannot set cookies. When a guard finds no access cookie
  but a refresh cookie, it redirects to `/auth/refresh?returnTo=<path>` (or
  `/admin/auth/refresh`); that Route Handler refreshes and redirects back.
  Server Actions refresh inline and retry once.
- Changing or resetting a password revokes all of that account's sessions.

## 6. Sequence diagrams

### 6.1 Visitor login

```mermaid
sequenceDiagram
    autonumber
    actor V as Visitor browser
    participant P as Next.js Proxy
    participant N as Next.js server
    participant B as Backend /api/v1

    V->>N: GET /login?returnTo=/booking/ebc-classic-teahouse
    N-->>V: Login form
    V->>N: POST Server Action login(email, password, returnTo)
    N->>N: Check Origin, Zod validate, check returnTo is an internal path
    N->>B: POST /auth/login (X-BFF-Key, X-Client-IP)
    B->>B: Rate limits by account and IP, verify password (Argon2id)
    alt Credentials valid
        B-->>N: 200 accessToken, refreshToken, expiry, visitor
        N-->>V: Set-Cookie __Host-hst_v_at, __Host-hst_v_rt (HttpOnly, Secure, Lax), redirect to returnTo
        V->>P: GET /booking/ebc-classic-teahouse
        P->>N: Visitor cookie present, forward
        N->>B: GET /auth/me (Bearer)
        B-->>N: 200 visitor
        N-->>V: Booking step 1
    else Wrong email or password
        B-->>N: 401 invalid_credentials
        N-->>V: "Email or password is incorrect", email kept, password cleared
    else Too many attempts
        B-->>N: 429 rate_limited, Retry-After
        N-->>V: "Too many tries. Try again in 4 minutes."
    end
```

### 6.2 Superadmin login with TOTP

```mermaid
sequenceDiagram
    autonumber
    actor A as Superadmin browser
    participant N as Next.js server
    participant B as Backend /api/v1/admin/auth

    A->>N: GET /admin/login
    N-->>A: Email and password form, no signup or reset link
    A->>N: POST Server Action adminLogin(email, password)
    N->>N: Check Origin, Zod validate
    N->>B: POST /admin/auth/login (X-BFF-Key, X-Client-IP)
    B->>B: Rate limits, progressive delay, verify password, AuditLog
    alt Password valid
        B-->>N: 200 mfaToken, expiresAt, enrolmentRequired
        N-->>A: Set-Cookie __Host-hst_a_mfa (5 min, Strict), redirect /admin/login/verify or /enrol
        A->>N: POST Server Action verifyMfa(code or recoveryCode)
        N->>N: Pending-MFA cookie present? If not, back to /admin/login
        N->>B: POST /admin/auth/mfa/verify (mfaToken, code)
        B->>B: TOTP check, 1 step drift, replay blocked, tries limited, AuditLog
        alt Code valid
            B-->>N: 200 accessToken, refreshToken, admin
            N-->>A: Clear pending cookie, Set-Cookie __Host-hst_a_at, __Host-hst_a_rt (Strict), redirect /admin
        else Wrong code
            B-->>N: 401 invalid_mfa_code
            N-->>A: Generic error
        end
    else Wrong password, rate limited or CAPTCHA needed
        B-->>N: 401 invalid_credentials, or 429 with Retry-After, or 401 with captchaRequired
        N-->>A: Generic error, countdown, or CAPTCHA slot
    end
```

### 6.3 Session refresh

```mermaid
sequenceDiagram
    autonumber
    actor V as Browser
    participant P as Next.js Proxy
    participant N as Next.js server
    participant R as Route Handler /auth/refresh
    participant B as Backend

    V->>P: GET /account (access cookie expired, refresh cookie present)
    P->>N: Refresh cookie present, forward
    N->>N: requireVisitor finds no access cookie and cannot set cookies while rendering
    N-->>V: 307 /auth/refresh?returnTo=/account
    V->>R: GET /auth/refresh?returnTo=/account
    R->>R: Check returnTo is an internal path
    R->>B: POST /auth/refresh (refreshToken)
    alt Refresh token valid
        B->>B: Rotate the token, keep the family, extend expiry
        B-->>R: 200 new accessToken, new refreshToken
        R-->>V: Set-Cookie both, 303 /account
        V->>N: GET /account
        N-->>V: Page
    else Reused, expired or revoked
        B->>B: Reuse outside the grace window revokes the whole family
        B-->>R: 401 session_expired
        R-->>V: Clear cookies, 303 /login?returnTo=/account
    end
    Note over N,B: Server Actions refresh inline the same way and retry once.
    Note over V,B: Admin is the same through /admin/auth/refresh, with the 15 min idle and 8 h limits.
```

### 6.4 Logout

```mermaid
sequenceDiagram
    autonumber
    actor V as Browser
    participant N as Next.js server
    participant B as Backend

    V->>N: POST Server Action logout()
    N->>N: Check Origin, read cookies
    N->>B: POST /auth/logout (Bearer access, refreshToken)
    B->>B: Revoke the session family, AuditLog for admins
    B-->>N: 204
    N-->>V: Clear both cookies (also when the backend call fails), redirect /
    Note over V,B: Log out everywhere calls POST /auth/logout-all.
    Note over V,B: Admin logout uses /admin/auth/logout and clears the admin cookies.
```

### 6.5 Booking with payment

```mermaid
sequenceDiagram
    autonumber
    actor V as Visitor browser
    participant N as Next.js server
    participant B as Backend
    participant G as Payment provider (hosted checkout)

    V->>N: Step 1, Server Action quote(packageId, departureId, people)
    N->>N: requireVisitor, check Origin, Zod validate
    N->>B: POST /bookings/quote
    B->>B: Check seats and rules, price from the package
    B-->>N: 201 quoteId, pricePerPerson, total, expiresAt (15 min)
    N-->>V: Step 2 travellers, then Step 3 review shows the server quote and its expiry
    V->>N: Server Action createBooking(quoteId, lead traveller, idempotencyKey)
    N->>B: POST /bookings (Bearer, Idempotency-Key)
    B->>B: Quote still valid? Seats still free? Hold seats until the quote expires
    alt OK
        B-->>N: 201 booking pending_payment (same booking again for the same key)
        V->>N: Step 4, Server Action startPayment(bookingNumber, idempotencyKey)
        N->>B: POST /payments (Idempotency-Key)
        B->>G: Create a checkout for the booking total
        G-->>B: Checkout URL
        B-->>N: 201 payment initiated, redirectUrl
        N->>N: redirectUrl host is on the provider allowlist?
        N-->>V: 303 to the hosted checkout
        V->>G: Pays on the provider page
        G-->>V: Redirect to /payments/return?payment=ID
        V->>N: GET /payments/return (Route Handler)
        N->>B: POST /payments/ID/return (provider params, recorded only)
        N-->>V: 303 /booking/slug/confirmation?booking=HST-7K3M9Q
        N-->>V: Confirmation shows Confirming payment
        G--)B: Signed webhook
        B->>B: Verify signature, amount and currency, idempotent, mark succeeded, booking pending_confirmation
        loop Every few seconds, up to 2 minutes
            V->>N: Server Action paymentStatus(bookingNumber)
            N->>B: GET /bookings/HST-7K3M9Q (Bearer)
            B-->>N: payment pending or succeeded or failed
        end
        N-->>V: Paid, or Payment failed (try again), or Still confirming (we will email you)
    else Quote expired, sold out, cancelled departure
        B-->>N: 409 quote_expired or sold_out or not_enough_seats or departure_cancelled
        N-->>V: Back to step 1 with live seats and a new quote
    end
    Note over B: The return redirect is never proof of payment. Only the verified webhook or a server-to-server lookup is.
```

## 7. Entities

### Shared rules

- `id`: UUID string, made by the backend.
- `slug`: `^[a-z0-9]+(?:-[a-z0-9]+)*$`, 3–80 characters, unique per entity
  type. The admin form suggests it from the name. Changing the slug of a
  published item keeps the old one as a redirect.
- `status` (content): `draft` | `published` | `archived`. Public endpoints
  return `published` only. Saving a published item updates it live (Q4).
- `version`: integer from 1. Every update sends the `version` it read; a
  stale one gets **409** `version_conflict` with the current item, and the
  form keeps the user's input.
- Admin responses carry `createdAt`, `updatedAt`, `publishedAt` (ISO 8601
  UTC), `createdBy`, `updatedBy`.
- `Money`: `{ amount: integer minor units, currency: 'NPR' | 'USD' }`. Never
  converted between currencies.
- Travel dates are `YYYY-MM-DD` in Nepal time.
- **Rich text** is a restricted Markdown subset: paragraphs, headings 2–3,
  bold, italic, bulleted and numbered lists, links. The backend rejects
  anything else and the server renders it without raw HTML. Links are
  `https:`, `mailto:` or an internal path.
- **Safe URLs:** external links `https:` only; internal links start with `/`
  but not `//` or `/\`. `javascript:`, `data:`, `vbscript:` and every other
  scheme are rejected.
- Publishing checks references: an item cannot be published while it points
  at a draft or archived item (422 `unpublished_dependency`). Archiving an
  item that published items depend on, or deleting one that packages or
  bookings depend on, gets 409 `in_use`.

### Destination

| Field                 | Type                                                 | Validation                                        |
| --------------------- | ---------------------------------------------------- | ------------------------------------------------- |
| slug, status, version |                                                      | shared rules                                      |
| name                  | string                                               | 2–80                                              |
| regionId              | uuid → Region                                        | required                                          |
| summary               | string                                               | 20–300                                            |
| description           | rich text                                            | 0–10 000                                          |
| difficulty            | `easy` \| `moderate` \| `challenging` \| `strenuous` |                                                   |
| typicalDays           | `{ min, max }`                                       | 1 ≤ min ≤ max ≤ 60                                |
| maxAltitudeM          | integer                                              | 0–8849                                            |
| bestSeasons           | Season[]                                             | 1–4 unique of `spring` `summer` `autumn` `winter` |
| permits               | string[]                                             | 0–10, each 2–80 (e.g. "Sagarmatha National Park") |
| startPoint, endPoint  | string                                               | 2–80                                              |
| referenceRouteId      | uuid → Route \| null                                 | required to publish; same destination             |
| coverImage            | `{ mediaId, alt }` \| null                           | required to publish; alt 5–200                    |
| gallery               | `{ mediaId, alt }[]`                                 | 0–20, ordered, alt required                       |
| popularity            | integer                                              | 0–1000, default sort                              |
| seo                   | `{ title?, description?, ogImageId? }`               | title ≤ 60, description ≤ 160                     |
| fromPrice             | Money \| null                                        | read only: cheapest published package             |

Relations: Region; Routes, Packages, FAQs and Testimonials point at it;
Guides list it.

### Region (small list, edited in Site settings)

`id`, `slug`, `name` (2–60), `summary` (0–300), `position` (0–999).

### Route (itinerary)

A day-by-day itinerary. A destination has one reference route (map and day
list); each package follows a route. Packages may share one.

| Field                 | Type               | Validation                                          |
| --------------------- | ------------------ | --------------------------------------------------- |
| slug, status, version |                    | shared rules                                        |
| name                  | string             | 2–80                                                |
| destinationId         | uuid → Destination | required                                            |
| summary               | string             | 0–300                                               |
| distanceKm            | number \| null     | 0–500, one decimal                                  |
| durationDays          | integer            | read only: number of days                           |
| days                  | RouteDay[]         | 1–60, reorderable; `day` is renumbered 1..n on save |

**RouteDay**

| Field        | Type                                                 | Validation                                  |
| ------------ | ---------------------------------------------------- | ------------------------------------------- |
| day          | integer                                              | 1–60                                        |
| title        | string                                               | 2–80                                        |
| description  | string                                               | 0–2000                                      |
| from, to     | string                                               | 2–80                                        |
| altitudeM    | integer                                              | 0–8849, where you sleep (or the high point) |
| walkingHours | number \| null                                       | 0–14, steps of 0.5                          |
| distanceKm   | number \| null                                       | 0–60                                        |
| stay         | `teahouse` \| `lodge` \| `hotel` \| `camp` \| `none` |                                             |
| meals        | (`breakfast` \| `lunch` \| `dinner`)[]               | unique                                      |
| coords       | `[lat, lng]`                                         | lat 26.3–30.5, lng 80.0–88.3 (Nepal)        |

### Guide

| Field                 | Type                                      | Visibility     | Validation             |
| --------------------- | ----------------------------------------- | -------------- | ---------------------- |
| slug, status, version |                                           |                | shared rules           |
| name                  | string                                    | public         | 2–80                   |
| photo                 | `{ mediaId, alt }` \| null                | public         |                        |
| bio                   | string                                    | public         | 0–2000                 |
| languages             | string[]                                  | public         | 1–10 ISO 639-1, unique |
| yearsExperience       | integer                                   | public         | 0–60                   |
| destinationIds        | uuid[]                                    | public         | 0–50                   |
| availability          | `available` \| `limited` \| `unavailable` | public         |                        |
| availabilityNote      | string                                    | public         | 0–200                  |
| licenceNumber         | string \| null                            | **admin only** | 3–40                   |
| contact               | `{ phone?, email? }`                      | **admin only** | E.164, email           |

Licence documents are not stored by the frontend. Public responses never
contain `licenceNumber` or `contact`; the public schema leaves them out, so
the mock and the HTTP client both drop them.

### Package

| Field                 | Type                       | Validation                                                         |
| --------------------- | -------------------------- | ------------------------------------------------------------------ |
| slug, status, version |                            | shared rules                                                       |
| title                 | string                     | 5–120                                                              |
| destinationId         | uuid → Destination         | required                                                           |
| routeId               | uuid → Route               | required; same destination                                         |
| guideIds              | uuid[] → Guide             | 0–5; the first is the lead guide _(your decision: several guides)_ |
| durationDays          | integer                    | 1–60, at least the route's days                                    |
| pricePerPerson        | Money                      | amount 1–100 000 000 minor units                                   |
| groupSize             | `{ min, max }`             | 1 ≤ min ≤ max ≤ 30                                                 |
| included, notIncluded | string[]                   | 0–30 items, each 2–200                                             |
| cancellationPolicy    | rich text                  | 0–3000                                                             |
| coverImage            | `{ mediaId, alt }` \| null | falls back to the destination's                                    |
| seo                   | as Destination             |                                                                    |

**Departure** (availability), a child of Package:

| Field                             | Type                              | Validation                            |
| --------------------------------- | --------------------------------- | ------------------------------------- |
| id, version                       |                                   |                                       |
| packageId                         | uuid                              |                                       |
| startDate                         | `YYYY-MM-DD`                      | after today (Nepal time) when created |
| seatsTotal                        | integer                           | 1 to the package's `groupSize.max`    |
| seatsHeld, seatsBooked, seatsLeft | integer                           | read only                             |
| status                            | `open` \| `closed` \| `cancelled` | admin view                            |

Public departures show `status` as `open`, `sold_out` (closed or no seats
left) or `cancelled`, as the site does today. A departure with bookings
cannot be deleted (409 `in_use`); it can be cancelled, and the admin is told
which bookings need a refund.

### Media

| Field         | Type                                                        | Validation                         |
| ------------- | ----------------------------------------------------------- | ---------------------------------- |
| id            | uuid                                                        |                                    |
| filename      | string                                                      | sanitized, ≤ 120                   |
| mimeType      | `image/jpeg` \| `image/png` \| `image/webp` \| `image/avif` | no SVG, GIF or PDF                 |
| bytes         | integer                                                     | ≤ 10 MB                            |
| width, height | integer                                                     | 400–8000 px each, ≤ 40 megapixels  |
| url           | string                                                      | on `MEDIA_HOST`                    |
| blurDataUrl   | string                                                      | ≤ 1 KB, made by the backend        |
| defaultAlt    | string                                                      | 0–200; each use sets its own alt   |
| credit        | `{ author, license, licenseUrl?, sourceUrl? }` \| null      | https URLs                         |
| usedBy        | `{ type, id, title }[]`                                     | read only: where the image is used |

Media in use cannot be deleted (409 `in_use`).

### SiteSettings (singleton)

| Field            | Type                                                             | Validation                             |
| ---------------- | ---------------------------------------------------------------- | -------------------------------------- |
| version          | integer                                                          |                                        |
| siteName         | string                                                           | 2–60                                   |
| tagline          | string                                                           | 0–120                                  |
| logo             | `{ mediaId, alt }` \| null                                       |                                        |
| defaultSeo       | `{ title, description, ogImageId? }`                             | title 2–60, description 50–160         |
| contact          | `{ email?, phone?, whatsapp?, address?, hours? }`                | email ≤ 254; phones E.164; empty hides |
| social           | `{ facebook?, instagram?, youtube?, tiktok?, x?, tripadvisor? }` | https URLs                             |
| navLinks         | `{ label, href }[]`                                              | 0–8; label 2–30; safe URL              |
| footerLinks      | `{ label, href }[]`                                              | 0–12; safe URL                         |
| footerAbout      | string                                                           | 0–300                                  |
| emergencyNumbers | `{ label, number }[]`                                            | 0–6; digits, 2–15                      |
| regions          | Region[]                                                         | 1–20                                   |
| notice           | string \| null                                                   | 0–200, site-wide banner                |

Saving publishes at once and writes the audit log.

### HomepageSection (fixed set)

The homepage has one section of each type below _(your decision: not a page
builder)_. The admin can edit, reorder and show or hide each one; it cannot
add or delete sections.

| Field                         | Type              | Validation                     |
| ----------------------------- | ----------------- | ------------------------------ |
| type                          | see below         | unique                         |
| position                      | integer           | 0–20; the hero is always first |
| visible                       | boolean           | the hero cannot be hidden      |
| data                          | depends on `type` | Zod discriminated union        |
| version, updatedAt, updatedBy |                   |                                |

| type                  | data                                                                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`                | eyebrow ≤ 40, title 5–80, lead ≤ 200, image `{ mediaId, alt }`, searchPlaceholder ≤ 60, popularSearches ≤ 6 × `{ label ≤ 30, href internal }` |
| `nextDepartures`      | title, lead, limit 1–12                                                                                                                       |
| `valueProps`          | title, items 1–6 × `{ title ≤ 60, body ≤ 300 }`                                                                                               |
| `popularDestinations` | title, lead, destinationIds 0–12 (empty: by popularity)                                                                                       |
| `regions`             | title, lead                                                                                                                                   |
| `howItWorks`          | title, steps 2–6 × `{ title, body }`                                                                                                          |
| `guidesCta`           | title, body, points ≤ 5, ctaLabel                                                                                                             |
| `testimonials`        | title, testimonialIds 0–12 (empty: latest)                                                                                                    |
| `faq`                 | title, faqIds 0–20 (empty: general FAQs)                                                                                                      |

### Page

| Field                 | Type           | Validation                       |
| --------------------- | -------------- | -------------------------------- |
| slug, status, version |                | shared rules plus reserved slugs |
| title                 | string         | 2–120                            |
| summary               | string         | 0–300                            |
| body                  | rich text      | 1–20 000                         |
| seo                   | as Destination |                                  |

### FAQ

| Field               | Type                                                                                                  | Validation        |
| ------------------- | ----------------------------------------------------------------------------------------------------- | ----------------- |
| id, status, version |                                                                                                       |                   |
| question            | string                                                                                                | 5–200             |
| answer              | rich text                                                                                             | 5–3000            |
| scope               | `{ type: 'general' }` \| `{ type: 'destination', destinationId }` \| `{ type: 'package', packageId }` | target must exist |
| category            | `booking` \| `payment` \| `trekking` \| `safety` \| `other`                                           |                   |
| position            | integer                                                                                               | 0–999             |

Order is set on `/admin/faqs/order`, one place at a time (everywhere, one
destination or one package), and saved with `PUT /admin/faqs/order` as
`{ items: [{ id, version }] }`. A stale version refuses the whole order
(409) and the screen keeps the owner's order. A new FAQ is saved with
position 999, so it goes last until the owner orders it.

### Testimonial

| Field                    | Type                                                  | Validation                              |
| ------------------------ | ----------------------------------------------------- | --------------------------------------- |
| id, status, version      |                                                       |                                         |
| authorName               | string                                                | 2–60 (first name and initial is enough) |
| authorCountry            | string                                                | ISO 3166-1 alpha-2                      |
| quote                    | string                                                | 20–1000                                 |
| rating                   | integer \| null                                       | 1–5                                     |
| tripMonth                | `YYYY-MM`                                             | not in the future                       |
| destinationId, packageId | uuid \| null                                          |                                         |
| photo                    | `{ mediaId, alt }` \| null                            |                                         |
| consent                  | `{ givenAt, method: 'email' \| 'form' \| 'written' }` | **required to publish**                 |

Testimonials come from real travellers with recorded consent. There is no
"generate" or "sample" option.

### Visitor

| Field                         | Type                   | Validation                           |
| ----------------------------- | ---------------------- | ------------------------------------ |
| id                            | uuid                   |                                      |
| email                         | string                 | ≤ 254, stored lowercase, unique      |
| fullName                      | string                 | 2–80                                 |
| phone                         | string                 | E.164 (country code picker + number) |
| country                       | string                 | ISO 3166-1 alpha-2                   |
| termsAcceptedAt, termsVersion | datetime, string       | set at signup                        |
| emailVerifiedAt               | datetime \| null       | must be set to log in                |
| status                        | `active` \| `disabled` |                                      |
| createdAt, lastLoginAt        | datetime               |                                      |

Password (backend only, never in a response): 12–128 characters, paste and
password managers allowed, checked against breached passwords, hashed with
Argon2id. The signup form shows a strength hint; the rule is the backend's.

The admin visitor list shows only name, email, country, status, bookings
count and dates. No phone in the list.

### AdminUser

Created only by the CLI. `id`, `email`, `name`, `role: 'superadmin'`,
`status`, `mfaEnrolled`, `lastLoginAt`. Ten single-use recovery codes.

### Quote

`id`, `packageId`, `departureId`, `people`, `pricePerPerson`, `total`,
`expiresAt` (15 min). Made only by the backend; the client never sends a
price.

### Booking

| Field                         | Type                                                                                                                             | Validation                                    |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| id                            | uuid                                                                                                                             |                                               |
| bookingNumber                 | string                                                                                                                           | `HST-` + 6 of `A-HJ-NP-Z2-9` (Q8)             |
| visitorId                     | uuid                                                                                                                             | from the session, never from the body         |
| quoteId                       | uuid                                                                                                                             | the quote it was made from                    |
| packageId, departureId        | uuid                                                                                                                             |                                               |
| snapshot                      | `{ packageSlug, packageTitle, departureDate, pricePerPerson }`                                                                   | read only                                     |
| people                        | integer                                                                                                                          | the package's group size rules and seats left |
| leadTraveller                 | `{ fullName, email, phone, country }`                                                                                            | prefilled from the account                    |
| note                          | string                                                                                                                           | 0–1000; "no passport or card numbers"         |
| total, amountPaid             | Money                                                                                                                            | read only, server worked out                  |
| status                        | `pending_payment` \| `pending_confirmation` \| `confirmed` \| `cancellation_requested` \| `cancelled` \| `declined` \| `expired` |                                               |
| holdExpiresAt                 | datetime \| null                                                                                                                 |                                               |
| cancellationRequest           | `{ reason, requestedAt }` \| null                                                                                                | reason 0–500                                  |
| createdAt, updatedAt, version |                                                                                                                                  |                                               |

Only one traveller's details are collected (the lead); other travellers are
a count _(collect only what is needed)_.

Status changes:

| From                   | To                     | Who                             |
| ---------------------- | ---------------------- | ------------------------------- |
| pending_payment        | pending_confirmation   | backend, after verified payment |
| pending_payment        | expired                | backend, when the hold lapses   |
| pending_payment        | cancelled              | visitor                         |
| pending_confirmation   | confirmed / declined   | admin (declined → refund)       |
| confirmed              | cancellation_requested | visitor                         |
| cancellation_requested | cancelled / confirmed  | admin                           |
| confirmed              | cancelled              | admin (re-auth)                 |

### Payment

| Field                 | Type                                                                             | Validation                        |
| --------------------- | -------------------------------------------------------------------------------- | --------------------------------- |
| id                    | uuid                                                                             |                                   |
| bookingId             | uuid                                                                             |                                   |
| provider              | string                                                                           | adapter name; `mock` for now (Q1) |
| providerReference     | string \| null                                                                   |                                   |
| amount                | Money                                                                            | equals the booking total          |
| status                | `initiated` \| `pending` \| `succeeded` \| `failed` \| `cancelled` \| `refunded` |                                   |
| failureCode           | string \| null                                                                   |                                   |
| createdAt, verifiedAt | datetime                                                                         |                                   |

Read only in the admin panel. Refunds happen in the provider's dashboard
until a provider is chosen. No card data reaches our site.

### AuditLog (append only)

| Field                | Type                                             | Notes                                                               |
| -------------------- | ------------------------------------------------ | ------------------------------------------------------------------- |
| id, at               |                                                  |                                                                     |
| actor                | `{ type: 'admin' \| 'visitor' \| 'system', id }` |                                                                     |
| action               | string                                           | e.g. `admin.login.failure`, `destination.publish`, `booking.status` |
| entityType, entityId | string \| null                                   |                                                                     |
| changes              | `{ path, from, to }[]`                           | secrets and personal data redacted                                  |
| ipPrefix             | string                                           | IPv4 /24 or IPv6 /48                                                |
| userAgent            | string                                           | ≤ 200                                                               |
| requestId            | string                                           |                                                                     |
| outcome              | `success` \| `failure`                           |                                                                     |

Logged: every admin login, MFA and re-auth attempt, every create, update,
publish, unpublish, archive and delete, booking status changes, visitor
disable. Kept one year (Q7). Read only.

## 8. REST contract

Full detail in [`docs/api/openapi.yaml`](../api/openapi.yaml).

| Area           | Base                   | Auth                                         |
| -------------- | ---------------------- | -------------------------------------------- |
| Visitor auth   | `/api/v1/auth/*`       | none, or visitor Bearer                      |
| Admin auth     | `/api/v1/admin/auth/*` | none, pending-MFA token, or admin Bearer     |
| Admin CRUD     | `/api/v1/admin/*`      | admin Bearer (audience `admin`)              |
| Public content | `/api/v1/public/*`     | none; published only                         |
| Bookings       | `/api/v1/bookings`     | visitor Bearer                               |
| Payments       | `/api/v1/payments`     | visitor Bearer; webhooks are provider-signed |

Every call except provider webhooks also needs `X-BFF-Key`.

- **Pagination:** `page` (from 1), `pageSize` (1–100, default 20).
  Responses: `{ items, page, pageSize, total, totalPages }`.
- **Search:** `q`, 1–100 characters.
- **Sort:** `sort=field` or `sort=-field`, from a list per endpoint; others
  get 422.
- **Errors:** `application/problem+json`:
  `{ type, title, status, code, detail?, fields?, requestId, retryAfter?, captchaRequired? }`.
  401 not signed in or expired; 403 wrong role or audience; 404; 409
  conflicts (`version_conflict`, `in_use`, `slug_taken`, `sold_out`,
  `not_enough_seats`, `quote_expired`, `departure_cancelled`,
  `invalid_state`); 422 validation; 429 rate limited with `Retry-After`.
- **Idempotency:** `POST /bookings` and `POST /payments` need an
  `Idempotency-Key` header. Same key and body → the same result.
- No superadmin signup endpoint exists.

## 9. Admin screens and endpoints

All under `/api/v1`. **Re-auth** means password or TOTP entered again in the
last 5 minutes (`POST /admin/auth/reauth`).

| Screen                                                   | Action                                                   | Endpoint                                                                  |
| -------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------- |
| `/admin/login`                                           | Password                                                 | `POST /admin/auth/login`                                                  |
| `/admin/login/verify`                                    | TOTP or recovery code                                    | `POST /admin/auth/mfa/verify`                                             |
| `/admin/login/enrol`                                     | Get QR and key / confirm code                            | `POST /admin/auth/mfa/enrol`, `POST /admin/auth/mfa/enrol/confirm`        |
| Every admin page                                         | Signed-in admin                                          | `GET /admin/auth/me`                                                      |
| Account menu                                             | Log out                                                  | `POST /admin/auth/logout`                                                 |
| (any)                                                    | Refresh                                                  | `POST /admin/auth/refresh`                                                |
| Re-auth dialog                                           | Password or TOTP                                         | `POST /admin/auth/reauth`                                                 |
| Dashboard                                                | Awaiting action, recent bookings, drafts                 | `GET /admin/dashboard`                                                    |
| Destinations list                                        | Search, filter region/difficulty/status, sort, page      | `GET /admin/destinations`                                                 |
| Destination new                                          | Save draft                                               | `POST /admin/destinations`                                                |
| Destination edit                                         | Load / save                                              | `GET`, `PATCH /admin/destinations/{id}`                                   |
|                                                          | Publish / unpublish                                      | `POST /admin/destinations/{id}/publish`, `/unpublish`                     |
|                                                          | Archive                                                  | `POST /admin/destinations/{id}/archive`                                   |
|                                                          | Delete (never published, nothing depends on it; re-auth) | `DELETE /admin/destinations/{id}`                                         |
|                                                          | Preview                                                  | `GET /admin/destinations/{id}` shown at `/admin/preview/destination/{id}` |
|                                                          | Pick or upload a photo (inside the image picker)         | `GET /admin/media`, `POST /admin/media/upload` → `POST /admin/media`      |
| Routes                                                   | Same set as destinations                                 | `/admin/routes…`                                                          |
| Guides                                                   | Same set                                                 | `/admin/guides…`                                                          |
| Packages                                                 | Same set                                                 | `/admin/packages…`                                                        |
| Package dates (Dates section of the package edit screen) | List / add                                               | `GET`, `POST /admin/packages/{id}/departures`                             |
|                                                          | Change day or seats, open or close                       | `PATCH /admin/departures/{id}`                                            |
|                                                          | Cancel (re-auth; cannot be undone)                       | `PATCH /admin/departures/{id}` with `status: cancelled`                   |
|                                                          | Delete (no seats booked or held)                         | `DELETE /admin/departures/{id}`                                           |
| Bookings                                                 | List, search, filter                                     | `GET /admin/bookings`                                                     |
| Booking detail                                           | Load                                                     | `GET /admin/bookings/{id}`                                                |
|                                                          | Change status (allowed moves only; cancel needs re-auth) | `POST /admin/bookings/{id}/status`                                        |
| Payments                                                 | List / detail (read only)                                | `GET /admin/payments`, `GET /admin/payments/{id}`                         |
| Visitors                                                 | List / detail (minimal data)                             | `GET /admin/visitors`, `GET /admin/visitors/{id}`                         |
|                                                          | Disable / enable (re-auth)                               | `POST /admin/visitors/{id}/disable`, `/enable`                            |
| Homepage                                                 | Load sections                                            | `GET /admin/homepage`                                                     |
|                                                          | Edit section                                             | `PATCH /admin/homepage/sections/{type}`                                   |
|                                                          | Reorder, show / hide                                     | `PUT /admin/homepage/order`                                               |
| Pages, FAQs, Testimonials                                | Same set as destinations                                 | `/admin/pages…`, `/admin/faqs…`, `/admin/testimonials…`                   |
| FAQs                                                     | Reorder one place (`/admin/faqs/order`), with versions   | `PUT /admin/faqs/order`                                                   |
| Media library                                            | List, search, filter unused                              | `GET /admin/media`                                                        |
|                                                          | Upload                                                   | `POST /admin/media` (via the upload Route Handler)                        |
|                                                          | Edit default alt, credit                                 | `PATCH /admin/media/{id}`                                                 |
|                                                          | Delete (unused only, re-auth)                            | `DELETE /admin/media/{id}`                                                |
| Site settings                                            | Load / save                                              | `GET`, `PUT /admin/site-settings`                                         |
| Audit log                                                | List, filter / one entry                                 | `GET /admin/audit-logs`, `GET /admin/audit-logs/{id}`                     |
| My security                                              | Change password (re-auth)                                | `POST /admin/auth/password`                                               |
|                                                          | New recovery codes (re-auth)                             | `POST /admin/auth/mfa/recovery-codes`                                     |
|                                                          | Sessions / revoke                                        | `GET /admin/auth/sessions`, `DELETE /admin/auth/sessions/{id}`            |

## 10. Threat model

| Threat                    | Frontend (Next.js) control                                                                                                                                                                                                                                                     | Backend control                                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Brute force**           | Show the backend's 429 with a countdown; CAPTCHA slot when the backend asks; disable submit while a request runs (UX only, not security).                                                                                                                                      | Rate limits per account and per IP; progressive delays keyed on account + IP, so an attacker elsewhere cannot lock the owner out; TOTP tries limited per pending-MFA token; alert email on repeated admin failures. |
| **Credential stuffing**   | Allow paste and password managers. CAPTCHA slot.                                                                                                                                                                                                                               | Breached-password check; per-IP and per-network limits; CAPTCHA when patterns look automated; TOTP for admins; new-device login email (Q5).                                                                         |
| **Account enumeration**   | Same message for unknown email and wrong password ("Email or password is incorrect"); signup, resend and forgot-password always end at "check your email".                                                                                                                     | Same status, body and timing either way (dummy hash for unknown emails). Signup with a known email sends a "you already have an account" email.                                                                     |
| **XSS**                   | React escaping; no `dangerouslySetInnerHTML` except JSON-LD with `<` escaped; rich text rendered from an allowlist on the server without raw HTML; safe-URL check before rendering any link; nonce CSP (§11). Tokens are httpOnly.                                             | Rejects HTML in plain fields, rejects unsafe URLs, validates rich text against the allowlist before storing.                                                                                                        |
| **CSRF**                  | Every state-changing Server Action checks `Origin` itself (Next.js skips its check when `Origin` is missing); custom Route Handlers check `Origin` and a CSRF token bound to the session; SameSite Lax (visitor) and Strict (admin); no GET changes data except token refresh. | Unreachable from browsers (BFF key, no CORS); Bearer tokens, not cookies.                                                                                                                                           |
| **Session theft**         | `__Host-` httpOnly Secure cookies; short access tokens; tokens never in URLs, props, logs or client state; "log out everywhere"; admin sessions list with revoke.                                                                                                              | Tokens stored hashed; rotation at login and on refresh; reuse detection revokes the family; admin 15 min idle and 8 h absolute; revoke all on password change or disable.                                           |
| **Clickjacking**          | CSP `frame-ancestors 'none'` and `X-Frame-Options: DENY`.                                                                                                                                                                                                                      | `X-Frame-Options: DENY` on API responses.                                                                                                                                                                           |
| **Open redirect**         | `returnTo` accepts only internal paths (§4 `return-to.ts`); admin `returnTo` only under `/admin`; redirects to payment checkout only to allowlisted hosts.                                                                                                                     | Never accepts a redirect URL from a client; return URLs come from server config.                                                                                                                                    |
| **Broken access control** | `requireVisitor()` / `requireSuperadmin()` in every protected layout, page, action and handler; Proxy only redirects; no admin data leaves the server before the guard passes.                                                                                                 | Audience and role checked on every endpoint; visitor data scoped to the token's visitor (404 for others' bookings); admin endpoints reject visitor tokens (403).                                                    |
| **Malicious uploads**     | Upload only behind `requireSuperadmin()` and a CSRF token; size and type checked before forwarding; no SVG.                                                                                                                                                                    | Magic-byte check, re-encode (drops scripts, polyglots, EXIF/GPS), pixel limit, random keys, separate cookieless media host, `nosniff`.                                                                              |
| **Price tampering**       | Forms send package id, departure id, group size and traveller details only; the review shows the server quote.                                                                                                                                                                 | Prices only from the package at quote time; booking uses the stored quote; payment for the stored total; webhook amount and currency checked; idempotency keys.                                                     |

Reset and verify tokens travel in the URL **fragment** (`#token=`), which
browsers never send to servers or logs; the page posts the token in a Server
Action and removes it from the address bar. Those pages send
`Referrer-Policy: no-referrer`. Logs record request ids, never emails,
tokens or URLs with tokens.

Every control the backend must enforce will be listed in
`docs/api/backend-security-requirements.md` (written with the admin login
step).

## 11. Security headers and CSP

Static headers in `next.config.ts` for every route:
`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy: strict-origin-when-cross-origin`,
`Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`,
and `Strict-Transport-Security: max-age=63072000; includeSubDomains` in
production only. `/admin/*` also gets `X-Robots-Tag: noindex, nofollow` and
`Cache-Control: no-store`.

**The nonce CSP and static rendering.** A nonce must be new on every
request, and Next.js adds it to its scripts only while rendering a request.
Static and ISR pages are rendered ahead of time, so their scripts carry no
nonce; a nonce CSP on them would block their scripts and break the page.
A nonce CSP on every page therefore means rendering every page per request:
no static HTML, no CDN caching of pages, slower first byte and more server
work, which matters on slow mobile connections in Nepal.

Options (Q3):

- **A (recommended):** nonce CSP (`script-src 'nonce-…' 'strict-dynamic'`)
  on routes that are dynamic anyway (`/admin`, `/account`, `/booking`, auth
  pages). Public pages stay static with a CSP that has
  `frame-ancestors 'none'; object-src 'none'; base-uri 'self';
form-action 'self'` but allows `'unsafe-inline'` scripts.
- **B:** nonce CSP everywhere, all pages dynamic.

The nonce is set in Proxy, which is the one job Proxy does beyond
redirects.

## 12. Testing

- Unit (Vitest), written first: guards, cookies, CSRF, `returnTo`, env
  checks, every Zod schema, the mock API (CRUD, pagination, 401, 403, 409,
  422, 429, 500).
- e2e (Playwright) at 375 px and 1280 px: visitor signup → verify → login →
  book → pay (mock checkout) → confirmed; wrong password, rate limit, expired
  session, malicious `returnTo`; admin login with TOTP, skipped MFA step,
  visitor on `/admin`, direct action calls without a session; destination
  create draft → not public → publish → public → edit → archive; price
  tampering, another visitor's booking, double submit, pending payment.
- The mock uses TOTP secrets and passwords from `.env.local` (and fixed test
  values injected by the test setup), never from source code.

## 13. Left to the builder

- Component choices within the existing UI kit, admin table layout, field
  order within a section.
- Exact cache tag names and file names inside `src/server`.
- Mock storage (in memory per server process).

## 14. Open questions

Your later requests answered the earlier questions on guest bookings, a bot
check, the admin URL and the payment provider. **Decided 2026-12-22: every
recommendation below (in bold) is accepted.** The provider itself is still to
be chosen (Q1).

1. **Payment provider decisions** (we build only the adapter now). To choose
   one we need: currencies (NPR only, or USD too); which methods travellers
   use (Khalti, eSewa, Fonepay QR, international cards); settlement account
   and company registration in Nepal; full payment or deposit (**deposit
   percentage per package, default 100 %**); refund policy and who refunds;
   webhook signing and a server-to-server status lookup (required);
   fees and who pays them. **Recommend one NPR wallet first and one
   card gateway for USD.**
2. **First-login MFA enrolment in the browser.** Until the owner enrols,
   anyone with the password could enrol their own TOTP. **Recommend the CLI
   creates the admin with "enrolment allowed" for 24 hours only; after that,
   enrolment needs `admin:reset-mfa` from the CLI.**
3. **CSP** (§11). **Recommend A: nonce CSP on dynamic routes, static pages
   keep their speed.**
4. **Draft copies of published content.** Saving a published item updates it
   live; the alternative keeps a separate draft until "Publish" (about twice
   the backend work). **Recommend live edits plus preview for v1.**
5. **New-device login emails.** **Recommend always for the admin, and for
   visitors too.**
6. **Seat counts on public pages.** **Recommend the backend calls a signed
   Next.js revalidation endpoint after each booking, plus live seats in the
   booking steps.**
7. **Audit log retention.** **Recommend one year; IP prefix only.**
8. **Booking number prefix.** Demo numbers use `CH-` (from the internal
   name). **Recommend `HST-`.**
9. **Agencies.** Packages link guides now; agencies are in today's data and
   pages but in none of your requests. **Recommend single operator: remove
   Agency, show "Operated by" from Site settings.**
10. **Account deletion for visitors.** **Recommend "Delete my account" in
    `/account`: anonymises the visitor, keeps bookings for accounting.**
11. **Header login state.** Reading the session in the header would make
    every public page dynamic. **Recommend the small client island calling
    `/api/session` (§3).**

## 15. After approval

Next: an implementation plan (superpowers writing-plans) in test-first
steps, in the order of your requests: foundation → visitor auth → admin
login → admin shell (design plan first) → Destinations module (stop for
review) → other modules → public pages from the API → booking and payment →
security review and backend handoff.
