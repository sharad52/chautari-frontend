---
name: api-layer
description: "How to add or change data access in Chautari: the ChautariApi interface in src/lib/api/types.ts, its mock implementation (in-memory catalog, bookings in localStorage) and its HTTP implementation, ApiError codes, domain types, Money as integer minor units, Zod validation and docs/api-contract.md. Use when a page needs new data, a new endpoint or query filter, a type changes, or sample data is added."
---

# Changing the API layer

Pages never know where data comes from. `getApi()` in `src/lib/api/index.ts`
returns the mock or HTTP implementation based on `NEXT_PUBLIC_API_MODE`
(`mock` by default). Only `src/lib/api/mock/**` may import
`@/lib/mock-data`; ESLint enforces this.

## Adding or changing a method: do every step

1. **Types**: add or change the domain type in `src/types/domain.ts`, and the
   method, query and view types in `src/lib/api/types.ts`. Prefer one joined
   view type (like `PackageDetail`) over making pages call several methods.
2. **Mock**: implement it in `src/lib/api/mock/`. Filter and sort in memory.
   Return copies, not references to the sample arrays. A missing slug returns
   `null`.
3. **HTTP**: implement it in `src/lib/api/http/` with `fetch` against
   `NEXT_PUBLIC_API_BASE_URL`. Parse the response with a Zod schema; do not
   cast. Map status codes to `ApiError` (404 on a detail → `null`, 400 →
   `validation`, 409 → `sold_out` / `not_enough_seats` / `past_departure` from
   the body's code, 5xx → `server`, a thrown fetch → `network`).
4. **Contract**: add the endpoint to `docs/api-contract.md`: method, path,
   query or body, response shape, error codes.
5. **Tests**: a Vitest test for the mock implementation, covering the filter
   or rule. Shared contract tests that run against the mock are better than
   one-off tests.

## Rules

- **Money** is `{ amount, currency }` with `amount` an integer in minor units
  (paisa, cents). Only `src/lib/money.ts` does arithmetic on it. Never use
  floats, never convert between NPR and USD. `budgetMax` only matches packages
  in the same currency.
- **Dates**: departure dates are `'YYYY-MM-DD'` strings in Nepal time. Use
  `src/lib/dates.ts` to compare; never `new Date('YYYY-MM-DD')` (that is UTC).
- **Errors**: throw `ApiError` with one of `not_found | validation | sold_out |
  not_enough_seats | past_departure | network | server`. Do not add a new code
  without updating the type, the UI messages in `src/i18n/en.ts` and the
  contract.
- **Booking rules are checked twice**: in the form (Zod + `canBook` from
  `src/lib/booking-rules.ts`) and again inside `createBooking` in both
  implementations. Reuse `canBook`; do not copy the logic.
- **Privacy**: bookings never hold passport or card data. Booking lookup is a
  POST with a JSON body, so an email never ends up in a URL, a log or a query
  string.
- **Mock bookings** run only in the browser and are kept in `localStorage`
  under `chautari:demo-bookings`, with `isDemo: true`. Guard `localStorage`
  access with a `typeof window` check and a clear error when called on the
  server.
- **Env**: read env vars only through `src/lib/env.ts`, which checks them with
  Zod.

## Sample data

- Lives in `src/lib/mock-data/`. Agencies and guides are invented and have
  `isSample: true`. No real company names, real people, reviews, ratings or
  licence numbers.
- Prices are a mix of NPR and USD, in minor units.
- Route coordinates must be real, plausible trail points in Nepal, in
  `[lat, lng]` order, so the map draws a sensible line.
- Keep slugs stable: they are URLs.
