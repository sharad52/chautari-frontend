# Backend security requirements

What chautari-backend must enforce. The Next.js server (the BFF) checks
sessions, roles, Origin and input on every request, but it is **not** a
security boundary on its own: anything below is the backend's job, and the
frontend's mock only imitates it for development and tests.

Each item says **Must** (required before `API_MODE=http` goes live) or
**Should**. "Mock" notes what the in-memory mock does today, so nobody
mistakes it for the real control.

Related: `docs/architecture/auth-and-admin.md` (design), `docs/api/openapi.yaml`
(contract).

## 1. Trust between the BFF and the backend

- **Must** accept requests only from the BFF: `X-BFF-Key` (a shared secret of
  at least 32 bytes, compared in constant time) plus network rules (private
  network or allowlisted IPs). No CORS: browsers never call the backend.
- **Must** treat `X-Client-IP` as the visitor's address **only** on requests
  that carry a valid `X-BFF-Key`. The BFF takes it from the first
  `X-Forwarded-For` hop, so the reverse proxy in front of Next.js **must**
  overwrite `X-Forwarded-For` (not append to a client-supplied one).
- **Should** log `X-Request-Id` with every entry, and never log tokens,
  passwords, emails, phone numbers or URLs with tokens.

## 2. Superadmin accounts

- **Must** have no HTTP endpoint that creates a superadmin, and no admin
  self-service password reset. Superadmins are created only by a CLI command
  (for example `admin:create`) run on the server.
- **Must** read the password at a hidden prompt (no echo), never from a
  command-line argument or an environment variable (both end up in shell
  history and process lists). Ask twice and compare.
- **Must** apply the same password rules as the API (12–128 characters) and
  reject passwords found in a breached-password list.
- **Must** provide CLI commands to reset a password (`admin:reset-password`),
  reset MFA (`admin:reset-mfa`) and disable an account. Each writes an audit
  log entry and revokes all the account's sessions.
- **Must** allow browser MFA enrolment only for an account the CLI created or
  reset less than **24 hours** ago that has not enrolled yet (decision Q2).
  After that, `POST /admin/auth/mfa/enrol/start` answers 403.
  _Mock:_ the window is counted from server start.

## 3. Passwords

- **Must** hash with **Argon2id** (at least the OWASP minimum: m=19 MiB, t=2,
  p=1; tune upward to about 0.5 s on the production server), with a unique
  salt per password. Rehash on login when the parameters change.
- **Must** run the same hash work for unknown emails (a dummy hash), so
  response time does not reveal which emails have accounts.
- **Must** revoke all of an account's sessions when its password changes or
  is reset. _Mock:_ scrypt, with a dummy hash for unknown emails.

## 4. Login, rate limits and lockout

- **Must** answer `401 invalid_credentials` for a wrong password, an unknown
  email, a disabled account and a visitor account used at the admin login,
  with the same body and similar timing.
- **Must** limit failed attempts **per account and per IP**: suggested 5 per
  account and 20 per IP in 15 minutes, answering `429 rate_limited` with
  `Retry-After` (seconds). The frontend shows a countdown from it; it does
  not count attempts itself.
- **Must** use **progressive delays, not a hard lockout** that an attacker
  could trigger to keep the owner out: per-account delays grow with failures,
  but a login from an IP and device that recently succeeded is not blocked by
  failures from elsewhere (for example, keep separate counters for "known
  device" and "unknown" sources, or require a CAPTCHA instead of refusing).
- **Must** set `captchaRequired: true` in the error after 3 failures for an
  account (and on 429), and verify the CAPTCHA token server-side with the
  provider when it is required. The frontend only shows a slot for the widget;
  no provider is chosen yet. _Mock:_ sets the flag, never checks a token.
- **Should** email the account owner on a login from a new device
  (decision Q5), and on every MFA or password change.

## 5. TOTP and recovery codes

- **Must** make the password step return only a short-lived MFA challenge
  token (5 minutes, single use, stored hashed) that opens nothing but the MFA
  endpoints.
- **Must** verify TOTP per RFC 6238 (SHA-1, 6 digits, 30 s) with at most
  ±1 step of drift, and **reject a code whose time step is not newer than the
  last accepted step for that account** (replay protection, also across
  sessions and for re-auth).
- **Must** limit MFA attempts: at most 5 per challenge, then the challenge is
  void (`401`), plus the per-account and per-IP limits of §4.
- **Must** store the TOTP secret encrypted at rest (a key outside the
  database), and show it only during enrolment.
- **Must** create 10 single-use recovery codes at enrolment, store only their
  hashes, compare case-insensitively, and delete a code when used. Show them
  once (the frontend never stores them). Using one writes an audit entry and
  emails the owner.

## 6. Sessions and tokens

- **Must** keep visitor and admin sessions completely separate: different
  token audiences, tables or a `kind` column, and endpoints. An admin endpoint
  given a visitor token answers **403**; a visitor endpoint given an admin
  token answers 403.
- **Must** issue opaque random tokens (at least 256 bits) and store only their
  hashes, so a database leak does not leak sessions. Each session is
  revocable on its own.
- **Must** create a **new session at every login** (never reuse or extend a
  session id from before authentication).
- **Must** rotate the refresh token on every use. Reuse of an already-rotated
  token outside a 30-second grace window revokes the whole session (token
  family). Within the window, return the same new pair (two tabs refreshing
  at once).
- **Must** enforce, for admins, a **15-minute idle timeout** and an
  **8-hour absolute limit** on the server (`401 session_expired`), and report
  both in `GET /admin/auth/me` (`idleExpiresAt`, `absoluteExpiresAt`). Any
  authenticated admin request resets the idle timer. The frontend's warning
  dialog only follows these values.
- **Must** keep access tokens short: 15 minutes for visitors, 5 minutes for
  admins. Refresh: visitors 30 days sliding and 90 days absolute.
- **Must** make logout revoke the session server-side, and offer "log out
  everywhere" (`POST /auth/logout-all`, admin sessions list with revoke).

## 7. Re-authentication for sensitive actions

- **Must** require a fresh `reauthUntil` (5 minutes after
  `POST /admin/auth/reauth` with the password or a new TOTP code) before:
  deleting published content or media, changing site settings that affect
  payments or contact details, changing the password or MFA, revoking other
  sessions, refunds and exports of personal data. Without it answer
  `403 reauth_required`. The frontend shows the re-auth dialog on that answer,
  but the check is the backend's.
- **Must** require it for `DELETE` of any content, even a draft (the
  destinations screen asks for it before every delete; the frontend only
  collects the proof).

## 8. Authorization on every endpoint

- **Must** check the token audience and the role `superadmin` on **every**
  `/api/v1/admin/*` endpoint, including uploads, exports and previews.
- **Must** scope every visitor endpoint to the token's own visitor: another
  visitor's booking answers **404** (not 403, so ids cannot be probed).
- **Must** never return admin-only fields from public endpoints (guide licence
  documents and private contact details, drafts, audit data).

## 9. Audit log

- **Must** append an entry (never update or delete through the API) for:
  every admin login, failed login, MFA failure, recovery code use, enrolment,
  re-auth, logout, session revoke, and every create, update, publish,
  unpublish and delete of content, settings, media, bookings and payments.
- Each entry: time, actor id, action, target type and id, request id, IP
  prefix (not the full IP), and a summary of changed fields (no secrets, no
  full personal data). Keep for one year (decision Q7).

## 10. Uploads

- **Must** check type by content (magic bytes), not by extension or the
  client's `Content-Type`; allow JPEG, PNG, WebP and AVIF only (no SVG).
- **Must** re-encode images (drops scripts, polyglots and EXIF/GPS), cap size
  and pixel count, store under random keys, and serve from a separate
  cookieless host with `X-Content-Type-Options: nosniff`.
- **Must** enforce the 10 MB limit itself and answer `413 payload_too_large`.
  The upload Route Handler (`POST /admin/media/upload`) checks the session, a
  CSRF token, the declared size and the first bytes before forwarding, but a
  check in the BFF is not a defence the backend can rely on.
- **Must** scan uploaded files for malware, or document why not. Real
  content checking (is this a photo, is it allowed) is the backend's job.

## 10a. Content editing (destinations and every module after it)

- **Must** validate every field with the limits in `docs/api/openapi.yaml`
  (lengths, ranges, enums, max 20 gallery items, alt text 5–200 characters)
  and answer `422 validation` with `fields[].path` in the same dotted form the
  frontend uses (`gallery.2.alt`, `typicalDays.max`, `seo.title`).
- **Must** treat rich text (`description` and every other rich field) as the
  allowlisted Markdown subset only: paragraphs, `##`/`###` headings, bullet
  and numbered lists, `**bold**`, `*italic*` and links whose target is
  `https:`, `mailto:` or a site path. Reject or strip anything else, including
  raw HTML and `javascript:`, `data:` and `vbscript:` links, **before storing**.
  The frontend renders it as React elements and never as HTML, which is a
  second layer, not the only one.
- **Must** keep slugs unique per content type (`409 slug_taken`) and reserve
  the slugs listed in `auth-and-admin.md` §3.
- **Must** require `version` on `PATCH` **and** on publish, unpublish and
  archive, and answer `409 version_conflict` with the stored record in
  `current` when it is stale. The frontend keeps the owner's input and asks
  again with the latest version; it never retries on its own.
- **Must** block publishing when something the item shows is unpublished
  (`422 unpublished_dependency`, field `referenceRouteId`), archiving while
  published packages use it (`409 in_use`) and deleting anything that was
  ever published or that packages or bookings use (`409 in_use`). The
  frontend hides Delete in those cases; hiding a button is not the check.
- **Must** keep fields the editing form does not send (`popularity`,
  `seo.ogImageId`) unchanged on `PATCH`. The BFF copies them
  from a fresh `GET`, never from the browser, but the backend must not trust
  the BFF to send them right.
- **Must** never return drafts or archived items from public endpoints, and
  answer `404` (not 403) for them.
- **Routes:** **must** check every day (`days[].coords` inside Nepal, days
  numbered 1..n in order, at most 60, walking hours in half hours) and work
  out `durationDays` from the days, never take it from the client. **Must**
  refuse archiving a route a published destination or package uses
  (`409 in_use`) and deleting one that was ever published or is used by
  anything. A destination's `referenceRouteId` **must** name a route of the
  same destination (`422`), and publishing it needs that route published.
- **Guides:** **must** leave `licenceNumber` and `contact` out of every
  public response (guide, destination, package and their lists), not just
  hide them; the frontend's strict `publicGuideSchema` rejects a reply that
  holds them, which is a check, not the protection. **Must** refuse archiving
  a guide that a published package names (`409 in_use`). Phone numbers are
  stored in E.164 form (`+9779812345678`).
- **Packages:** **must** take `pricePerPerson` only as an integer of minor
  units with `NPR` or `USD` (1 to 100,000,000), never convert currencies,
  and refuse a `routeId` of another destination (`422 mismatch`). The BFF
  reads the typed price as text into minor units and never sends a float, but
  the backend must not rely on it. **Must** block publishing while the
  destination or route is a draft (`422 unpublished_dependency`, fields
  `destinationId` / `routeId`).
- **Departures:** **must** check that `/admin/departures/{id}` belongs to a
  package the caller may edit, refuse a start date that is not after today
  (`422 past`) or repeats one of the package's dates (`422 taken`), refuse
  fewer seats than booked plus held (`422 below_booked`) and a new day once
  anyone booked (`422 has_bookings`), keep `cancelled` final
  (`409 invalid_state`), refuse deleting a date with booked or held seats
  (`409 in_use`), and require a fresh re-auth for cancelling
  (`403 reauth_required`). Cancelling a booked date **must** start the
  refund and notification work; the frontend only warns.
- **Media:** **must** work out `usedBy` itself from every place that can
  hold an image (content, homepage sections, site settings), refuse
  `DELETE /admin/media/{id}` while anything uses it (`409 in_use`) and
  without a fresh re-auth (`403 reauth_required`), check `version` on
  `PATCH` (`409 version_conflict`), and accept credit links only as https.
  Deleting **must** also remove the stored file and its resized copies. The
  BFF hides the delete button while an image is used and links each use to
  its edit screen only for ids that are UUIDs; neither replaces these checks.
- **FAQs:** **must** check that a scope's destination or package exists,
  take `PUT /admin/faqs/order` only as `{ items: [{ id, version }] }` with
  each id once, refuse the whole order with `409 version_conflict` if any
  version is stale (no partial reorder), and bump each FAQ's version. Lists
  sort by position, then oldest first (new FAQs, saved at 999, go last). Public
  lists **must** return only published FAQs of the asked place.
- **Homepage:** only the fixed section types exist; `PATCH
/admin/homepage/sections/{type}` **must** refuse any other type and validate
  `data` against that type's schema (popular searches are paths on this site
  only), with the section's `version` (`409`). `PUT /admin/homepage/order`
  **must** list every section once with its `version`, keep the hero first
  and shown, and refuse the whole order if any version is stale (`409`). The
  public `GET /homepage` returns visible sections only; picked destinations,
  testimonials and FAQs that are not published are never served.
- **Site settings:** `PUT /admin/site-settings` **must** check the session,
  the role and `version` (`409 version_conflict`), and validate every field
  as the schema does: footer links https or a path on this site only (never
  `javascript:`, `data:`, `vbscript:` or `//host`), social links https only,
  phones in `+<country code><number>` form, emergency numbers digits only.
  Removing a region a destination uses **must** be refused with
  `409 in_use`. The public `GET /site-settings` returns only public fields
  (never `updatedBy`). The frontend checks links again before rendering
  them; that is defence in depth, not the control.
- **Testimonials:** **must** refuse publishing without `consent` (date and
  method; `422 unpublished_dependency` on `consent`), refuse removing consent
  from a published testimonial (`422` on `consent`), refuse a `tripMonth` or
  consent date after today in Nepal, and never serve an unpublished one
  publicly. The admin form says why; it is not the control.
- **Pages:** **must** refuse a slug the site's own routes use (the list is
  `reservedPageSlugs` in `src/lib/schemas/content.ts`: `admin`, `packages`,
  `faqs`, `sitemap` and the rest) with `422` on `slug`, and serve
  `GET /pages/{slug}` only for published pages. A page lives at `/<slug>`,
  so a missed reserved slug would let content shadow nothing (Next.js routes
  win) but could confuse visitors; keep the backend list in step with the
  frontend one when routes are added.

## 11. Bookings, prices and payments

- **Must** compute every price and total from the package and departure at
  quote time; ignore any amount sent by a client. Bookings use the stored
  quote; quotes expire.
- **Must** take an `Idempotency-Key` on booking and payment creation and
  return the first result for a repeated key.
- **Must** treat only a **verified provider webhook** (signature checked,
  amount and currency checked against the stored payment) or a
  server-to-server status lookup as proof of payment. The browser's return
  from the provider proves nothing.
- **Must** make webhook handling idempotent (the same event twice changes
  nothing) and record every event.
- **Must** never receive or store card details: payment happens on the
  provider's hosted page.
- **Must** refuse a request body that carries a price, total, amount,
  currency or visitor id (`422`): requests name the package, departure,
  group size, quote or booking only.
- **Must** answer another visitor's booking with the same `404` as an
  unknown booking number, on every booking and payment endpoint.
- **Must** hold seats from booking until `holdExpiresAt`, then expire the
  booking and release the seats; a paid booking keeps its seats.
- **Must** answer a repeated `Idempotency-Key` with a different body with
  `409 idempotency_mismatch`, and keep keys per visitor. The frontend derives
  keys from the visitor and the quote (booking) or the visitor, booking and
  attempt (payment), so retries reuse them.
- **Must** charge the booking's stored total, once (full payment, decision
  G7), and allow one live checkout per booking: a new one cancels an
  abandoned one; none while a payment is `pending`.
- **Must** answer checkout `redirectUrl`s only on the provider hosts the
  frontend allows (`PAYMENT_CHECKOUT_HOSTS`); the frontend refuses any other
  host and never follows it.
- **Must** treat the return redirect (`POST /payments/{id}/return`) as a
  record only. Its query, including any "status", never changes a payment.
- **Must** allow admin status moves only from the status table
  (`allowedTransitions`), check the booking's `version` (`409
version_conflict`), and require a fresh re-auth to cancel a confirmed
  booking or disable a visitor (`403 reauth_required`). Disabling a visitor
  revokes all their sessions.
- **Must** keep payments read only for admins; refunds happen in the
  provider's dashboard until a refund endpoint is designed.
- **Must** return only minimal personal data in admin visitor lists (name,
  email, country, status, booking count, dates); the phone is on the detail
  only.

## 12. Responses and errors

- **Must** answer errors as `application/problem+json` with a stable `code`,
  never stack traces or internal messages; add `Retry-After` on 429.
- **Must** send `Cache-Control: no-store` on every authenticated response.

## 13. My security and the audit log (phase h)

The frontend screens are `/admin/security` and `/admin/audit`; the review is
`docs/security/review-2026-12-23.md`. Every rule below is the backend's to
enforce: the screens only show its answers.

- **Must** treat `X-Client-User-Agent` like `X-Client-IP`: trusted only with a
  valid `X-BFF-Key`, stored cut to 200 characters, used for the audit log and
  the sessions list, never for decisions. The BFF now sends it, the IP and
  `X-Request-Id` on every call, content and media included.
- **Change password** (`POST /admin/auth/password`): **Must** check the
  current password (it is the re-auth), rate limit wrong ones per account
  (`429` with `retryAfter`), apply §3 to the new one, refuse the current
  password as the new one (`422 fields.newPassword = reused`), revoke every
  other session of that admin while keeping this one, write an audit entry
  and email the owner.
- **New recovery codes** (`POST /admin/auth/mfa/recovery-codes`): **Must**
  need a fresh re-auth, void every old code at once, return the 10 new codes
  only in this answer, and report `recoveryCodesLeft` in `GET /admin/auth/me`.
- **Move to a new authenticator** (`POST /admin/auth/mfa/rotate`, then
  `/rotate/confirm`): **Must** need a fresh re-auth **made with a TOTP code
  or recovery code, not the password** (`403 reauth_required` otherwise), so
  a stolen session plus the password cannot replace the second factor. The
  old secret stays valid until a code from the new one is confirmed; an
  unconfirmed move lapses after 10 minutes (`409`). Show the new secret only
  in the start answer. A lost phone goes through a recovery code and the CLI
  `admin:reset-mfa`, never through an endpoint.
- **Sessions** (`GET /admin/auth/sessions`, `DELETE /admin/auth/sessions/{id}`,
  `POST /admin/auth/sessions/revoke-others`): **Must** list only the caller's
  own live sessions with the device string, the IP **prefix** (IPv4 /24,
  IPv6 /48), started and last active; answer `404` for another admin's
  session id and `409` for the caller's current one (that is logout).
- **Audit log** (`GET /admin/audit-logs`, `/{id}`): in addition to §9,
  **Must** give every entry `actor.label` (the admin's display name,
  "Visitor" or "System"; never an email), mark hidden values with
  `changes[].redacted = true` instead of sending them (passwords, codes,
  tokens, secrets, emails, phones, passports, notes, addresses), support the
  `outcome`, `actorType`, `entityType`, `action` prefix, `from`/`to` and `q`
  filters, and offer no update, delete or export endpoint.

## What the frontend does today (for contrast)

| Control                                                  | Frontend                                             | Backend                        |
| -------------------------------------------------------- | ---------------------------------------------------- | ------------------------------ |
| Session and role check on every page, action and handler | Yes (`requireSuperadmin`, `currentAdmin`)            | Must, on every endpoint        |
| Origin check on Server Actions (CSRF)                    | Yes, missing Origin refused                          | Not applicable (BFF key)       |
| Input validation                                         | Zod on every action                                  | Must validate again            |
| Generic login errors                                     | Yes                                                  | Must return identical errors   |
| Rate limits, lockout, CAPTCHA                            | Shows countdown and CAPTCHA slot only                | Must enforce                   |
| TOTP check, replay, attempt limits                       | None (passes the code on)                            | Must enforce                   |
| Idle and absolute timeouts                               | Warning dialog that follows the server               | Must enforce                   |
| Re-auth                                                  | Dialog and `hasRecentReauth` check                   | Must enforce `reauth_required` |
| Prices and totals                                        | Sends none; shows the server's quote                 | Must price and charge          |
| Duplicate bookings and payments                          | Server-derived idempotency keys; button locks        | Must enforce the key           |
| Proof of payment                                         | Shows "Confirming payment" until the backend says    | Must verify webhook or lookup  |
| Another visitor's booking                                | Shows the same 404                                   | Must return 404                |
| Seat holds and expiry                                    | Shows the hold time                                  | Must hold and release          |
| Booking status moves                                     | Buttons from `allowedTransitions` only               | Must enforce the table         |
| Cookies                                                  | httpOnly, Secure, SameSite Strict (admin), `__Host-` | Hashed, revocable sessions     |
