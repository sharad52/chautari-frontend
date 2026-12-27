# Backend handoff

For the chautari-backend team: what the frontend expects, so the switch from
the built-in mock to the real backend is a configuration change.

**The sources of truth, in order:**

1. [`docs/api/openapi.yaml`](../api/openapi.yaml): every operation, request
   and answer. `src/server/api/http/contract.test.ts` fails if the frontend
   calls anything the spec does not describe.
2. [`docs/api/backend-security-requirements.md`](../api/backend-security-requirements.md):
   what the backend must enforce (§ numbers below point there). Every
   **Must** is required before `API_MODE=http` goes live.
3. The Zod schemas in `src/lib/schemas/`: the frontend parses **every**
   answer with them, so an extra field is ignored but a missing or mistyped
   one is an error (the page shows its error state).

`docs/api-contract.md` describes the first, read-only API and is superseded by
the spec.

## 1. How the frontend calls the backend

```
browser ──► Next.js server (BFF) ──► chautari-backend /api/v1
            cookies, Origin, Zod      X-BFF-Key + Bearer token
```

The browser never calls the backend and never sees a token: the BFF keeps
them in httpOnly cookies and calls the backend from server code only
(`src/server/api/http/`).

| Header                | Sent                          | Meaning                                                                                                      |
| --------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `X-BFF-Key`           | always                        | Shared secret proving the call comes from the BFF (§1). Reject anything without it.                          |
| `Authorization`       | signed-in calls               | `Bearer <access token>` the backend issued. Visitor and admin tokens are separate kinds (§6).                |
| `X-Client-IP`         | always (when known)           | The visitor's address, first `X-Forwarded-For` hop. Trust only with a valid key (§1).                        |
| `X-Client-User-Agent` | always (when known)           | The browser string, printable ASCII, at most 200 characters. For the audit log and sessions list only (§13). |
| `X-Request-Id`        | always                        | Correlates logs; echo it as `requestId` in errors.                                                           |
| `Idempotency-Key`     | `POST /bookings`, `/payments` | Same key and body → same result; same key, other body → `409 idempotency_mismatch` (§11).                    |

The client sends JSON (`multipart/form-data` for `POST /admin/media`), uses
`cache: no-store`, refuses redirects and gives up after 10 seconds.

**Errors** are `application/problem+json` with
`{ type, title, status, code, requestId, detail?, fields?: [{ path, code, message }], retryAfter?, captchaRequired?, current? }`.
`code` must be one of `problemCodeSchema` in `src/lib/schemas/common.ts`.
How the frontend uses them:

| Answer                 | The frontend                                                                                 |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| `401`                  | Tries the refresh token once, then sends the person to log in.                               |
| `403 reauth_required`  | Opens the "Confirm it is you" dialog and repeats the action after `POST /admin/auth/reauth`. |
| `403` other            | Treated like a missing session: never shows the item.                                        |
| `404`                  | Not found page (also for another visitor's booking, §8).                                     |
| `409 version_conflict` | "Someone else saved this first", with `current` to reload.                                   |
| `409` other codes      | The message for that code (sold out, in use, slug taken, …).                                 |
| `422` with `fields`    | Each message next to its field (`path` is the form field, e.g. `contact.email`).             |
| `429`                  | "Try again in N minutes" from `retryAfter` (or the `Retry-After` header).                    |
| `5xx`, timeout         | The page's error state; nothing is retried automatically.                                    |

**Lists** take `page`, `pageSize` (≤ 100), `sort` (`field` or `-field`),
`status`, `q` and the filters in the spec, and answer
`{ page, pageSize, total, totalPages, items }`.

**Money** is `{ amount: integer minor units, currency }`, never floats, never
converted. **Dates** of departures are `YYYY-MM-DD` in Nepal time; timestamps
are ISO 8601 with a zone.

## 2. Endpoint checklist

Auth: **public** (key only), **visitor** (visitor token), **admin**
(superadmin token, role checked on every call, §8), **reauth** (also needs a
fresh re-auth, §7). Every admin change writes an audit entry (§9, §13).

| Group              | Endpoints (see the spec for each)                                                                                                                      | Auth                                             | Rules                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ | -------------------------------------------------------------------- |
| Visitor accounts   | `POST /auth/signup`, `verify-email`, `resend-verification`, `login`, `refresh`, `logout`, `forgot-password`, `reset-password`; `GET /auth/me`          | public; `me` visitor                             | §3, §4, §6                                                           |
| Admin login        | `POST /admin/auth/login`, `mfa/verify`, `mfa/enrol`, `mfa/enrol/confirm`, `refresh`, `logout`, `reauth`; `GET /admin/auth/me`                          | MFA challenge, then admin                        | §2, §4, §5, §6, §7                                                   |
| My security        | `POST /admin/auth/password`, `mfa/recovery-codes`, `mfa/rotate`, `mfa/rotate/confirm`, `sessions/revoke-others`; `GET`, `DELETE /admin/auth/sessions…` | admin; codes and rotate reauth (rotate: by code) | §13                                                                  |
| Public content     | `GET /public/site-settings`, `homepage`, `regions`, `destinations[/{slug}]`, `packages[/{slug}]`, `guides[/{slug}]`, `pages/{slug}`, `faqs`, `sitemap` | public                                           | §8 (no admin-only fields)                                            |
| Bookings (visitor) | `POST /bookings/quote`, `POST /bookings`, `GET /bookings[/{number}]`, `POST …/cancel`, `POST …/cancellation-request`                                   | visitor, own bookings only                       | §11                                                                  |
| Payments           | `POST /payments`, `POST /payments/{id}/return`; `POST /payments/webhooks/{provider}` (provider → backend, not the BFF)                                 | visitor; return public; webhook signed           | §11                                                                  |
| Content (admin)    | destinations, routes, guides, packages, pages, faqs, testimonials: list, get, create, `PATCH`, `DELETE`, `POST /{id}/{publish                          | unpublish                                        | archive}`; departures; `PUT /admin/faqs/order`                       | admin; delete reauth | §7, §10a |
| Media              | `GET`, `POST` (multipart), `PATCH`, `DELETE /admin/media…`                                                                                             | admin; delete reauth                             | §10                                                                  |
| Site and homepage  | `GET`, `PUT /admin/site-settings`; `GET /admin/homepage`, `PUT …/sections/{type}`, `PUT …/order`                                                       | admin; payment or contact settings reauth        | §7, §10a                                                             |
| Sales              | `GET /admin/bookings[/{id}]`, `POST …/status`; `GET /admin/payments[/{id}]`; `GET /admin/visitors[/{id}]`, `POST …/{disable                            | enable}`                                         | admin; cancelling a confirmed booking and disabling a visitor reauth | §11                  |
| Audit log          | `GET /admin/audit-logs[/{id}]`                                                                                                                         | admin, read only                                 | §9, §13                                                              |

`GET /admin/dashboard`, `GET /public/testimonials`, `POST /auth/logout-all`
and `POST /auth/change-password` are in the spec for the backend's
completeness; the frontend does not call them yet.

## 3. Mock-only behaviour to leave behind

None of this exists with `API_MODE=http`; the backend must not copy it.

- `src/server/api/mock/` (in-memory data, the `MOCK_*` variables, `MOCK_FAULTS`).
- `MOCK_ADMIN_FIXED_CODE`: a review shortcut; the server refuses it outside `next dev` with the mock.
- `/mock-checkout/[paymentId]` and `/mock-media/[id]`: they answer 404 in http mode. The real checkout is the provider's hosted page (`PAYMENT_CHECKOUT_HOSTS`); media URLs come from the backend.
- The mock's rate limits, lockout and replay checks only imitate §4 and §5 for tests.
- Admins are created by the backend CLI (`admin:create`, `admin:reset-password`, `admin:reset-mfa`, §2). There is no signup page or endpoint for them.

## 4. Environment (Next.js server)

| Variable                   | With the real backend                                                                  |
| -------------------------- | -------------------------------------------------------------------------------------- |
| `API_MODE`                 | `http`                                                                                 |
| `BACKEND_URL`              | e.g. `https://backend.internal/api/v1`, no trailing slash, reachable only from the BFF |
| `BFF_API_KEY`              | the shared secret, at least 32 characters, same value as the backend's                 |
| `MEDIA_URL`                | the public address of the photos, same value as the backend's `S3_PUBLIC_URL`          |
| `PAYMENT_CHECKOUT_HOSTS`   | the provider's checkout hosts, comma separated                                         |
| `CSRF_SECRET`              | 32+ random characters                                                                  |
| `NEXT_PUBLIC_SITE_URL`     | the public https address (used for the Origin check)                                   |
| `ALLOW_MOCK_API`, `MOCK_*` | unset                                                                                  |

The reverse proxy in front of Next.js must overwrite `X-Forwarded-For` (§1)
and terminate TLS.

## 5. Switch-over steps

1. Backend implements the spec and every **Must**; run its own tests for §1–§13.
2. Point a staging frontend at it (`API_MODE=http`, the variables above).
3. Run the frontend checks against staging: `npm test` (includes the
   contract drift test) and `npm run e2e` (the e2e accounts come from the
   mock: create matching test accounts with the CLI, or run the admin specs
   by hand).
4. Walk the security checklist: tokens never reach the browser; a visitor
   token on an admin endpoint answers 403; another visitor's booking answers
   404; a forged payment return changes nothing; re-auth is asked for every
   action listed in §7 and §13.
5. Create the first superadmin with the CLI, enrol MFA in the browser, save
   the recovery codes.
6. Production: same variables, mock variables unset. The server refuses to
   start in mock mode in production.
