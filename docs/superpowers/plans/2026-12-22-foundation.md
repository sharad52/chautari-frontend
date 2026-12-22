# Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The server-only base every later step builds on: env, schemas, one API interface with mock and HTTP implementations, cookies, guards, CSRF, `returnTo`, security headers. No page UI.

**Architecture:** `src/lib/schemas` holds Zod schemas shared by server and client (types inferred). `src/server` (every file `import 'server-only'`) holds env, the `BackendApi` interface, its `http` and `mock` implementations behind `getApi()`, session cookies, guards and security helpers. `src/proxy.ts` only redirects and sets the CSP. Existing pages keep using the old `src/lib/api` catalog until the "public pages from the API" step; the old layer loses its HTTP mode so the browser can never reach the backend.

**Tech Stack:** Next.js 16.5.3 (Proxy, `cookies()`, Server Actions), React 19.3, TypeScript 6 strict, Zod 4, Vitest 5, Playwright, node:crypto.

**Spec:** `docs/architecture/auth-and-admin.md` (approved), `docs/api/openapi.yaml`, `CLAUDE.md`.

## Global Constraints

- Every file in `src/server/**` starts with `import 'server-only'`.
- No `any`, no `@ts-ignore`, no disabled lint rules.
- `API_MODE` is `mock` | `http`; with `NODE_ENV=production` and `API_MODE=mock` the server refuses to start unless `ALLOW_MOCK_API=true`.
- Only `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_MAP_TILE_URL` stay public (plus the contact values until the settings step).
- Cookies: `HttpOnly`, `Secure`, `Path=/`, `__Host-` prefix in production; visitor `SameSite=Lax`, admin `SameSite=Strict`.
- Cookie names (production): `__Host-hst_v_at`, `__Host-hst_v_rt`, `__Host-hst_a_at`, `__Host-hst_a_rt`, `__Host-hst_a_mfa`. Development: the same without `__Host-`.
- Lifetimes: visitor access 15 min, visitor refresh 30 days; admin access 5 min, admin idle 15 min, absolute 8 h; pending MFA 5 min.
- Mock tokens are 32 random bytes, base64url. Mock credentials only from env (`MOCK_*`), never in source.
- Errors from the API layer are `BackendError` with `status`, `code` (Problem codes in openapi.yaml), `fields`, `retryAfter`, `captchaRequired`, `current`.
- Run npm inside WSL with Node 24; checks: lint, typecheck, test, build, e2e.

## Review Focus

1. A `returnTo` like `/\evil.com`, `//evil.com`, `/%09/evil.com`, `https://evil.com`, `javascript:alert(1)` or a non-string must fall back, never redirect off-site. → Task 3 tests.
2. A visitor token placed in the admin cookie must not pass `requireSuperadmin()`. → Task 8 test.
3. A state-changing request with **no** `Origin` header must be rejected (Next.js lets it through). → Task 4 test.
4. A stale `version` on update must return 409 with the current item, not overwrite. → Task 7 test.
5. A public read must never return drafts or a guide's `licenceNumber`/`contact`. → Task 7 test.

---

### Task 1: Server env and the mock-in-production refusal

**Files:**

- Create: `src/server/env.ts`, `src/server/env.test.ts`, `src/instrumentation.ts`, `test/server-only-stub.ts`
- Modify: `package.json` (add `server-only`), `vitest.config.mts` (alias `server-only` → stub), `.env.example`, `playwright.config.ts`, `src/lib/env.ts` (drop `NEXT_PUBLIC_API_MODE`, `NEXT_PUBLIC_API_BASE_URL`), `src/lib/api/index.ts` (mock only)

**Interfaces:**

- Produces: `parseServerEnv(raw: Record<string, string | undefined>): ServerEnv` (pure, throws `Error` listing problems); `serverEnv(): ServerEnv` (memoised over `process.env`).
- `ServerEnv = { nodeEnv; apiMode: 'mock' | 'http'; backendUrl?: string; bffApiKey?: string; csrfSecret: string; siteUrl: string; isProduction: boolean; showAdminLoginLink: boolean; mock: { visitor?: {email, password}; admin?: {email, password, totpSecret, mfaEnrolled}; faults: string } }`

- [ ] Step 1: tests — `production + mock` throws `/refuses to start in mock mode/`; same with `ALLOW_MOCK_API=true` passes; `http` without `BACKEND_URL` or with `BFF_API_KEY` under 32 chars throws; production without `CSRF_SECRET` (≥ 32) throws; development without `CSRF_SECRET` gets a random 32-byte secret; `SHOW_ADMIN_LOGIN_LINK` defaults `false`; `MOCK_ADMIN_TOTP_SECRET` must be base32.
- [ ] Step 2: run, expect FAIL (module missing).
- [ ] Step 3: implement with Zod; `instrumentation.ts` `register()` calls `serverEnv()` when `NEXT_RUNTIME === 'nodejs'`.
- [ ] Step 4: run, expect PASS; `.env.example` gets server vars and empty `MOCK_*` placeholders; Playwright env gets `API_MODE=mock`, `ALLOW_MOCK_API=true`, test mock credentials.
- [ ] Step 5: commit.

### Task 2: Zod schemas for every entity

**Files:**

- Create: `src/lib/schemas/{common,catalog,content,people,auth,booking,system,index}.ts`, `src/lib/schemas/schemas.test.ts`

**Interfaces:**

- Produces (schema → inferred type of the same name without `Schema`): common `slugSchema`, `uuidSchema`, `moneySchema`, `dateOnlySchema`, `safeUrlSchema`, `httpsUrlSchema`, `internalPathSchema`, `richTextSchema(max)`, `imageRefSchema`, `publicImageSchema`, `seoSchema`, `problemSchema`, `pageOf(item)`, `adminMeta`, `contentStatusSchema`; catalog `regionSchema`, `routeDaySchema`, `routeInputSchema`, `adminRouteSchema`, `destinationInputSchema`, `adminDestinationSchema`, `publicDestinationSchema`, `publicDestinationDetailSchema`, `guideInputSchema`, `adminGuideSchema`, `publicGuideSchema` (strict: no licence/contact), `publicGuideDetailSchema`, `packageInputSchema`, `adminPackageSchema`, `publicDepartureSchema`, `publicPackageSchema`, `publicPackageSummarySchema`, `publicPackageDetailSchema`, `departureInputSchema`, `adminDepartureSchema`; content `mediaSchema`, `siteSettingsUpdateSchema`, `adminSiteSettingsSchema`, `publicSiteSettingsSchema`, `homepageSectionTypeSchema`, `homepageSectionDataSchema` (discriminated on `type`), `adminHomepageSectionSchema`, `pageInputSchema`, `adminPageSchema`, `publicPageSchema`, `faqInputSchema`, `adminFaqSchema`, `publicFaqSchema`, `testimonialInputSchema`, `adminTestimonialSchema`, `publicTestimonialSchema`, `sitemapSchema`; people `visitorSchema`, `adminUserSchema`, `adminMeSchema`; auth `signupRequestSchema`, `loginRequestSchema`, `tokenPairSchema`, `visitorSessionSchema`, `adminSessionSchema`, `mfaChallengeSchema`, `mfaVerifyRequestSchema`, `mfaEnrolmentSchema`, `reauthRequestSchema`, …; booking `quoteRequestSchema` (strict), `quoteSchema`, `createBookingRequestSchema` (strict), `bookingSchema`, `paymentSchema`; system `auditLogSchema`, `dashboardSchema`.
- Every `…UpdateSchema` = input + `version`.

- [ ] Step 1: tests — slug rejects `Bad Slug`, `a`, `-x`; money rejects `1.5`; `safeUrlSchema` rejects `javascript:alert(1)`, `JaVaScRiPt:…`, `data:…`, `//evil.com`, `/\evil.com`, accepts `https://x.org` and `/packages`; route day rejects coords outside Nepal; `routeInputSchema` rejects days 1,3; `destinationInputSchema` rejects `typicalDays {min:5,max:3}`; `publicGuideSchema.parse` strips nothing silently but **rejects** an object with `licenceNumber` (strict); `quoteRequestSchema` and `createBookingRequestSchema` reject an extra `total` field; `packageInputSchema` rejects `groupSize {min:4,max:2}`; `homepageSectionDataSchema` rejects a hero `popularSearches.href` of `https://evil.com`; `signupRequestSchema` rejects an 11-char password and `acceptTerms:false`; rich text rejects `<script>`.
- [ ] Step 2–4: fail, implement, pass.
- [ ] Step 5: commit.

### Task 3: `safeReturnTo`

**Files:** Create `src/lib/return-to.ts`, `src/lib/return-to.test.ts`

**Interfaces:** `safeReturnTo(value: unknown, fallback: string, options?: { within?: '/admin' }): string`

Rules: string ≤ 512 chars; starts with `/`; second char not `/` or `\`; no `\`, no control or whitespace characters (also after one `decodeURIComponent`); resolves against `https://internal.invalid` to the same origin; not an auth page (`/login`, `/signup`, `/auth/…`, `/admin/login…`, `/admin/auth/…`); with `within`, the path is `within` or starts with `within/`. Returns pathname + search + hash.

- [ ] Step 1: tests for the Review Focus #1 inputs plus `/booking/ebc-classic-teahouse` → kept, `/account?tab=1#x` → kept, `/login` → fallback, `/admin/packages` with `within:'/admin'` → kept, `/account` with `within:'/admin'` → fallback, `undefined`/`['x']` → fallback.
- [ ] Step 2–5: fail, implement, pass, commit.

### Task 4: CSRF — Origin check and tokens

**Files:** Create `src/server/security/csrf.ts`, `src/server/security/csrf.test.ts`

**Interfaces:**

- `isSameOrigin(headers: Headers, siteUrl: string): boolean` — `Origin` must equal `new URL(siteUrl).origin`; missing `Origin` → false.
- `assertSameOrigin(): Promise<void>` — reads `headers()`, throws `CsrfError` (status 403).
- `createCsrfToken(binding: string, secret: string, random?: () => Buffer): string` → `nonce.mac` (base64url, HMAC-SHA256 over `csrf:v1:${binding}:${nonce}`).
- `verifyCsrfToken(token: unknown, binding: string, secret: string): boolean` (timing-safe).
- `csrfBinding(sessionCookieValue: string | undefined): string` — SHA-256 of the cookie value, or `'anon'`.
- `assertCsrf(request: Request, binding: string): void` — Origin + `X-CSRF-Token` header; throws `CsrfError`.

- [ ] Step 1: tests — matching Origin passes; other origin, `null`, missing → false; token verifies; token for another binding, tampered mac, wrong secret, malformed strings fail; `assertCsrf` rejects a request with a valid token but a foreign Origin.
- [ ] Step 2–5.

### Task 5: Session cookies

**Files:** Create `src/server/session/cookies.ts`, `src/server/session/cookies.test.ts`

**Interfaces:**

- `type SessionKind = 'visitor' | 'admin'`
- `cookieNames(isProduction: boolean): { visitor: { access, refresh }; admin: { access, refresh, mfa } }`
- `cookieOptions(kind: SessionKind | 'mfa', maxAgeSeconds: number, env: { isProduction: boolean; siteUrl: string }): { httpOnly: true; secure: boolean; path: '/'; sameSite: 'lax' | 'strict'; maxAge: number }`
- `interface CookieJar { get(name): { value: string } | undefined; set(name, value, options): void; delete(name): void }` (matches Next's cookie store)
- `writeSession(jar, kind, tokens: TokenPair, now: Date)`, `clearSession(jar, kind)`, `readSession(jar, kind): { access?: string; refresh?: string }`, `writeMfaPending(jar, token, expiresAt, now)`, `readMfaPending(jar)`, `clearMfaPending(jar)`

- [ ] Step 1: tests — production names start `__Host-`, development names don't; every option has `httpOnly`, `path:'/'`; production `secure:true`; development `secure` only for an https site URL; visitor `lax`, admin and mfa `strict`; `maxAge` = seconds until expiry, never negative; `clearSession('visitor')` leaves admin cookies; `readSession('admin')` ignores visitor cookies.
- [ ] Step 2–5.

### Task 6: `BackendApi` interface, `BackendError`, HTTP client

**Files:** Create `src/server/api/{types,errors,index}.ts`, `src/server/api/http/{client,index}.ts`, `src/server/api/http/http.test.ts`

**Interfaces:**

- `class BackendError extends Error { status; code: ProblemCode; fields?: FieldError[]; retryAfter?: number; captchaRequired?: boolean; current?: unknown }`, `isBackendError(e)`.
- `BackendApi = { auth: VisitorAuthApi; adminAuth: AdminAuthApi; public: PublicApi; admin: AdminContentApi }` with token-first methods, e.g. `auth.login(input: LoginRequest, ctx: CallContext): Promise<VisitorSession>`, `auth.me(token: string): Promise<Visitor>`, `adminAuth.login`, `mfaVerify`, `mfaEnrolStart`, `mfaEnrolConfirm`, `refresh`, `logout`, `me`, `reauth`; `public.siteSettings()`, `homepage()`, `regions()`, `listDestinations(q)`, `getDestination(slug)`, `listPackages(q)`, `getPackage(slug)`, `listGuides(q)`, `getGuide(slug)`, `getPage(slug)`, `listFaqs(q)`, `listTestimonials(q)`, `sitemap()`; `admin.destinations | routes | guides | packages | pages | faqs | testimonials: ContentCrud<Admin, Input, Update, Query>` with `list(token, query)`, `get(token, id)`, `create(token, input)`, `update(token, id, input)`, `remove(token, id)`, `transition(token, id, action: 'publish'|'unpublish'|'archive', version)`; `admin.siteSettings.get/put`, `admin.homepage.get/updateSection/order`.
- `CallContext = { clientIp?: string; requestId?: string }`.
- `getApi(): BackendApi` — the only place that reads `apiMode`.
- Bookings, payments, admin sales and audit are added to the interface in their own steps.

- [ ] Step 1: tests with a fake `fetch` — sends `X-BFF-Key`, `Authorization: Bearer`, `X-Client-IP`, `X-Request-Id`; JSON body; parses with the schema; 404 on `getX(slug)` → `null`; problem+json 409 → `BackendError` with `code:'version_conflict'` and `current`; 429 → `retryAfter` from header; network failure → `BackendError(503,'server')`; a response that fails the schema → `BackendError(502,'server')`; a public guide with `licenceNumber` from the backend is rejected.
- [ ] Step 2–5.

### Task 7: Mock backend

**Files:** Create `src/server/api/mock/{index,store,seed,ids,collection,auth,totp,public,faults,password}.ts` and tests `mock.test.ts`, `totp.test.ts`, `collection.test.ts`. Modify `eslint.config.mjs` (mock-data allowed in `src/server/api/mock/**`).

**Interfaces:**

- `createMockApi(options: { env: ServerEnv['mock']; now?: () => Date; today?: () => string; random?: (n: number) => Buffer }): BackendApi`
- `seedId(key: string): string` — deterministic UUID from a seed key (SHA-256, version nibble 4).
- `createCollection<A, I>(spec)` — list with `page`/`pageSize`/`q`/`sort`/filters, create (422 with fields from Zod, 409 `slug_taken`), update (409 `version_conflict` with `current`), transition (publish checks dependencies → 422 `unpublished_dependency`), remove (409 `in_use` unless never published and unreferenced).
- `totp(secretBase32: string, at: Date, digits = 6): string` (RFC 6238, SHA-1, 30 s).
- Faults: `MOCK_FAULTS="public.listDestinations=500,auth.login=429"` → that call throws `BackendError` with that status.
- Auth: unknown token → 401; visitor token on `adminAuth.me`/`admin.*` → 403; login 5 failures per email in 15 min → 429 with `retryAfter`, `captchaRequired` after 3; admin password → MFA challenge only; MFA code reuse in the same 30 s step → 401; admin idle 15 min / absolute 8 h → 401 `session_expired`.

- [ ] Step 1: tests — RFC 6238 vector (`GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ`, t=59 s → `287082`); seed has 6 destinations, 12 packages, 9 guides, published; public list excludes a draft created by admin; public guide has no `licenceNumber`; create with bad slug → 422 with `fields[0].path === 'slug'`; duplicate slug → 409; update with stale version → 409 with `current`; page 2 of size 2; sort `name`; search `q=langtang`; visitor login success/wrong password/429; visitor token on `adminAuth.me` → 403; admin login returns `mfaToken` and **no** session; `mfaVerify` with the right code → session; replayed code → 401; fault env → 500.
- [ ] Step 2–5.

### Task 8: Guards and refresh handlers

**Files:** Create `src/server/session/{visitor,admin,context}.ts`, `src/server/session/guards.test.ts`, `src/app/auth/refresh/route.ts`, `src/app/admin/auth/refresh/route.ts`, `src/server/session/refresh.ts`, `src/server/session/refresh.test.ts`

**Interfaces:**

- `getVisitorSession(): Promise<{ visitor: Visitor; accessToken: string } | null>`
- `requireVisitor(returnTo: string): Promise<{ visitor; accessToken }>` — no cookies → `redirect('/login?returnTo=…')`; refresh only (or access rejected with 401) → `redirect('/auth/refresh?returnTo=…')`.
- `authenticateVisitor(): Promise<{ ok: true; session } | { ok: false; status: 401 }>` for Route Handlers.
- `getAdminSession()`, `requireSuperadmin(returnTo: string)` (→ `/admin/login` or `/admin/auth/refresh?returnTo=…`, `returnTo` checked with `within:'/admin'`), `authenticateSuperadmin()`; role must be `superadmin`, a 403 from the backend counts as signed out.
- `handleRefresh(request: Request, kind: SessionKind): Promise<Response>` — validates `returnTo`, calls `api.<kind>.refresh`, writes cookies, 303 back; on failure clears cookies and 303 to the login page.
- `src/server/session/context.ts`: `callContext(): Promise<CallContext>` (client IP from `x-forwarded-for` first hop, request id).

- [ ] Step 1: tests (mock `next/headers` and `next/navigation`, fake API) — no cookie → redirect login with encoded `returnTo`; access valid → session; access missing + refresh → redirect refresh; access rejected 401 + refresh → redirect refresh; visitor token in admin cookie (backend 403) → redirect `/admin/login`; role not superadmin → redirect; pending-MFA cookie alone → redirect `/admin/login` (skipped MFA); `requireSuperadmin('https://evil.com')` uses `/admin`; refresh handler with `returnTo=//evil.com` redirects to `/account`; failed refresh clears both cookies.
- [ ] Step 2–5.

### Task 9: Proxy, CSP and security headers

**Files:** Create `src/server/security/headers.ts` (pure, no `server-only` so Proxy and `next.config.ts` can import it), `src/server/security/headers.test.ts`, `src/proxy.ts`. Modify `next.config.ts`.

**Interfaces:**

- `staticHeaders(isProduction: boolean): Array<{ key; value }>` — `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`, HSTS `max-age=63072000; includeSubDomains` only in production.
- `isDynamicArea(pathname): boolean` — `/admin`, `/account`, `/booking`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`.
- `buildCsp({ nonce?: string; isDev: boolean; mapTileOrigin: string }): string` — with nonce: `script-src 'self' 'nonce-…' 'strict-dynamic'`; without: `script-src 'self' 'unsafe-inline'`; always `default-src 'self'`, `img-src 'self' data: blob: <tiles>`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`; dev adds `'unsafe-eval'`.
- `proxy(request)`: dynamic areas get a nonce CSP (request and response header, `x-nonce`); `/admin` also `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store`; optimistic redirects: `/admin/*` (not `/admin/login*`, `/admin/auth/*`) without admin cookies → `/admin/login`; `/account*`, `/booking/*` without visitor cookies → `/login?returnTo=`.

- [ ] Step 1: tests for `buildCsp`, `staticHeaders`, `isDynamicArea`, and the proxy's redirect decision function `proxyDecision(pathname, cookieNames present)`.
- [ ] Step 2–4: implement; `next.config.ts` `headers()` applies `staticHeaders` to `/:path*`.
- [ ] Step 5: full phase check including e2e (static CSP must not break the existing pages or the map); commit.

## After the plan

Report checks, commit hashes, and stop for review. Next request in line: visitor authentication.
