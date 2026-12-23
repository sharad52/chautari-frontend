# Visitor booking and payment (phase g) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A signed-in visitor books a departure, pays through a mock hosted
checkout and follows the booking in `/account/bookings`; the owner manages
bookings, sees payments and visitors in `/admin`. The browser never sends or
stores a price, and no card data touches the site.

**Architecture:** The contract already describes every call
(`docs/api/openapi.yaml`: `/bookings/quote`, `/bookings`, `/payments`,
`/payments/{id}/return`, `/admin/bookings`, `/admin/payments`,
`/admin/visitors`), and `src/lib/schemas/booking.ts` has the schemas. This
phase adds them to `BackendApi`, implements them in the mock backend, builds
the pages on Server Actions guarded by `requireVisitor()` /
`requireSuperadmin()`, and removes the old browser-only demo booking
(`src/lib/api`, `localStorage` bookings, `/packages/[slug]/book`,
`/bookings/lookup`, the booking bridge).

**Tech Stack:** Next.js 16 App Router, Server Actions, one Route Handler
(`/payments/return`), Zod 4, Vitest, Playwright, the mock backend in
`src/server/api/mock`.

**Spec:** the phase (g) request, `docs/architecture/auth-and-admin.md` §3
(routes), §6.5 (sequence), §7 (Quote, Booking, Payment, status table), §9
(screen → endpoint) and §10 (threat model).

## Decisions for you (please approve or change)

| #   | Question                               | My recommendation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | What "mock hosted checkout" looks like | **A page outside the site frame at `/mock-checkout/[paymentId]`**, only in mock mode (404 otherwise), clearly labelled "Test payment page, no money moves". It shows the amount the server stored and four buttons: Pay, Fail, Cancel, Leave pending. "Pay" marks the payment as paid through a simulated provider webhook inside the mock backend, _not_ through the return redirect. The browser then lands on `/payments/return`, which records the return and redirects to the confirmation. The real checkout will be the provider's own page. |
| G2  | What happens to the old demo booking   | **Removed.** `/packages/[slug]/book` → 308 to `/booking/[slug]`; `/bookings/lookup` → 308 to `/account/bookings` (both in the approved route map). The `localStorage` bookings, `src/lib/api`, the booking bridge and the old wizard components go; the four old booking e2e specs are rewritten for the new flow. "Book this date" links go to `/booking/[slug]?departure=<id>`.                                                                                                                                                                   |
| G3  | What a visitor fills in                | **Date and number of people; then the lead traveller only** (name, email, phone, country, prefilled from the account and editable for this booking) **and an optional note** ("no passport or card numbers"). The other travellers are a count, as the approved design says.                                                                                                                                                                                                                                                                        |
| G4  | How double bookings are prevented      | **The idempotency key comes from the server, not the browser:** a keyed hash of visitor id + quote id for the booking, and visitor id + booking number + attempt number for a payment. Refresh, Back, a double click or a second tab on the same quote all send the same key and get the same booking. The submit button also locks while sending, but that is comfort, not the protection.                                                                                                                                                         |
| G5  | Quote and seat hold                    | **15 minutes**, as approved. The review step shows the server's total and "Price held until 14:32 (Nepal time)" with a countdown. When it runs out, Continue gets a fresh quote with live seats instead of an error. A booking holds its seats until `holdExpiresAt` (the quote's expiry, plus 15 minutes for paying); after that it becomes `expired` and the seats return.                                                                                                                                                                        |
| G6  | "Confirming payment"                   | **The confirmation page asks the server every 3 seconds for up to 2 minutes**, then says "Still confirming. We will email you; you can also check My bookings." With JavaScript off it shows a "Check again" link. Paid: "Payment received, waiting for the agency to confirm" (`pending_confirmation`). Failed or cancelled: says so and offers "Try paying again" while the hold lasts.                                                                                                                                                           |
| G7  | Full payment or deposit                | **The full total, once,** until you decide otherwise (listed in the provider decisions doc).                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| G8  | Visitor cancelling                     | Unpaid (`pending_payment`): **Cancel** at once, seats released. Confirmed: **Ask to cancel** with a reason; you decide in the admin panel. Waiting for confirmation (`pending_confirmation`): **no button**, the page says to contact you, because the contract has no visitor move from that state.                                                                                                                                                                                                                                                |
| G9  | Admin status changes and refunds       | Only the moves in the approved status table, offered as buttons from the server's `allowedTransitions`. Cancelling a confirmed booking asks for the password again. Declining or cancelling a paid booking shows "Refund it in the payment provider's dashboard": **no refund button** until a provider is chosen. Payments stay read only.                                                                                                                                                                                                         |
| G10 | Visitors screen                        | **List and detail with the minimal data in the contract** (name, email, country, status, number of bookings, joined, last login; phone and booking numbers on the detail page), plus Disable / Enable with re-auth, which the contract has. No export, no notes.                                                                                                                                                                                                                                                                                    |
| G11 | Provider decisions                     | A new `docs/architecture/payment-provider-decisions.md` lists what you need to decide, without choosing: provider(s) for NPR (wallets) and cards (USD), merchant account and settlement, deposit or full payment, fees, refunds and the refund policy, webhook and lookup support, currencies, hold time, receipts and tax invoices.                                                                                                                                                                                                                |
| G12 | When I stop                            | **One commit per task below, then stop at the end** with the checks and a table mapping each spec line and test to where it is proven.                                                                                                                                                                                                                                                                                                                                                                                                              |

## Global Constraints

- The browser sends only `packageId`, `departureId` and `people` for a quote,
  then `quoteId` + lead traveller + note for a booking, then a booking number
  for a payment. Every schema is strict: any price, total, amount, currency or
  visitor id in a request is refused (422), not ignored.
- Every visitor Server Action: `assertSameOrigin()` → Zod → `requireVisitor(path)`
  → backend with the visitor's token → map `BackendError` to a message. The
  visitor id always comes from the session.
- Another visitor's booking number answers **404**, exactly like an unknown
  number (same page, same timing path); never 403.
- The payment redirect goes only to a host on the server's allowlist
  (`PAYMENT_CHECKOUT_HOSTS`; in mock mode the site itself). Anything else is
  refused and logged without the URL's query.
- The return redirect is never proof of payment. Only the backend's verified
  status changes a booking; the return handler records the query and redirects.
- Booking numbers may appear in URLs; names, emails, phones and notes never do,
  and never appear in logs.
- Money from the server only, shown with `formatMoney`, never converted.
- Every screen: loading, empty, error, success, keyboard, 375px and 1280px.
  Public text in `src/i18n/en.ts`; colours from `@theme` tokens.
- Before each commit: lint, typecheck, test, build and the changed e2e specs;
  the full e2e run in three batches before the last commit.

## Review Focus

- A visitor opens the review step, waits 16 minutes, then confirms: they get a
  fresh quote with live seats, never a booking at the old price.
- Two tabs book the last seats at once: one booking succeeds, the other gets
  "sold out" with the live seats, and no seats are counted twice.
- A visitor pays, then presses Back to the payment step and clicks Pay again:
  the same paid booking is shown, with no second payment.
- A departure is cancelled by the owner while a visitor is on the review step:
  the booking is refused with "This date has been cancelled".
- The provider returns to `/payments/return` with a forged `status=paid`: the
  confirmation still says "Confirming payment" until the backend reports it.

---

### Task 1: Booking, payment and sales calls in the API and the mock backend

**Files:** `src/server/api/types.ts`, `src/server/api/http/index.ts`,
new `src/server/api/mock/bookings.ts` (+ test), `src/server/api/mock/store.ts`,
`src/server/api/mock/index.ts`, `src/lib/schemas/booking.ts` (+ admin list
queries), `docs/api/openapi.yaml` (only if a gap shows up),
`playwright.config.ts` (`visitor-N-<project>@e2e.test` accounts, like owners).

**Produces:** `BackendApi.bookings` {`quote`, `create(token, input, idempotencyKey)`,
`listMine`, `getMine`, `cancel`, `requestCancellation`}, `BackendApi.payments`
{`start(token, bookingNumber, idempotencyKey)`, `recordReturn(id, params)`},
`BackendApi.admin.bookings` {`list`, `get`, `changeStatus`},
`admin.payments` {`list`, `get`}, `admin.visitors` {`list`, `get`, `setStatus`};
mock-only `mockCheckout` {`get(paymentId)`, `complete(paymentId, outcome)`}.

- [ ] Tests first (mock): price fields in a quote or booking body → 422;
      another visitor's booking → 404; same key + same body → same booking, same
      key + different body → 422 `idempotency_mismatch`; expired quote → 409
      `quote_expired`; too few seats → 409 `not_enough_seats`; cancelled departure
      → 409 `departure_cancelled`; a return with `status=paid` leaves the payment
      `initiated`; `complete(…, 'paid')` → booking `pending_confirmation`; lapsed
      hold → `expired` and seats back; admin moves outside the status table → 409;
      visitor list holds only the contract's fields.
- [ ] Implement, run the tests, run the checks, commit.

### Task 2: The booking steps at `/booking/[slug]`

**Files:** `src/app/(site)/booking/[packageSlug]/{page,actions,loading}.tsx`,
`src/server/booking/{quote,create,keys}.ts` (+ tests),
`src/components/booking/*` (new steps, reusing `DepartureList`, `PriceTag`,
`Field`, `ErrorSummary`), redirects from `/packages/[slug]/book`.

- [ ] Logged out → `/login?returnTo=/booking/<slug>` (and the date, if one
      was picked).
- [ ] Step 1 date and people (live seats, `no-store`) → server quote. Step 2
      lead traveller and note. Step 3 review with the server quote and countdown.
      Confirm → booking → payment step. Sold out, expired quote, cancelled date
      and not enough seats each land back on step 1 with a plain message.
- [ ] e2e: tampered hidden fields (price, total, another package's departure)
      change nothing; double click creates one booking; logged out returns to the
      same package.

### Task 3: Payment: mock checkout, return handler and confirmation

**Files:** `src/app/(site)/booking/[packageSlug]/{pay,confirmation}/page.tsx`,
`src/app/payments/return/route.ts`, `src/app/mock-checkout/[paymentId]/page.tsx`,
`src/server/booking/payment.ts` (+ test), `src/server/env.ts`
(`PAYMENT_CHECKOUT_HOSTS`), `docs/architecture/payment-provider-decisions.md`.

- [ ] Start payment (server key, host allowlist) → mock checkout → return
      handler (records, 303) → confirmation polling (G6). Paid, failed, cancelled,
      pending and "still confirming" states.
- [ ] e2e: pending payment stays "Confirming payment"; forged return query
      does not confirm; failed payment offers a retry; paying twice makes one
      payment.

### Task 4: My bookings, and the old demo booking removed

**Files:** `src/app/(site)/(auth)/account/bookings/{page,loading}.tsx`,
`.../bookings/[bookingNumber]/{page,actions}.tsx`, `AccountMenu` ("My
bookings"), redirects from `/bookings/lookup`; delete `src/lib/api/**`,
`src/server/public/booking-bridge.ts`, the old wizard components and
`src/lib/booking-draft.ts`; extend `content-sources.test.ts` to booking paths.

- [ ] List (paginated, newest first, empty state), detail with status,
      payments, Pay now while unpaid, Cancel or Ask to cancel (G8).
- [ ] e2e: visitor B opening visitor A's booking number gets the same 404 page
      as an unknown number; cancellation request shows on the booking.

### Task 5: Admin bookings

**Files:** `src/app/admin/(panel)/bookings/{page,loading,actions}.tsx`,
`.../bookings/[id]/page.tsx`, `src/server/admin/bookings.ts` (+ test).

- [ ] List with search (number, name, email), status, package and date
      filters; detail with traveller, payments, cancellation request and the
      allowed moves (G9); re-auth for cancelling a confirmed booking; 409 conflict
      banner.
- [ ] e2e: confirm a paid booking, decline with a reason, visitor sees it.

### Task 6: Admin payments and visitors

**Files:** `src/app/admin/(panel)/{payments,visitors}/**`,
`src/server/admin/{payments,visitors}.ts` (+ tests), dashboard counts from
the mock.

- [ ] Payments: read-only list and detail, link to the booking. Visitors:
      list and detail with minimal data (G10), Disable / Enable with re-auth;
      a disabled visitor is signed out and cannot book.
- [ ] Update `docs/api/backend-security-requirements.md` (quote pricing,
      idempotency storage, seat holds under concurrency, webhook verification,
      checkout host allowlist, 404 for others' bookings), the proof table, then
      the full checks in three e2e batches, commit and stop.
