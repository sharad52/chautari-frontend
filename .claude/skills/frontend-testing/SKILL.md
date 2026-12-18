---
name: frontend-testing
description: "How to test Chautari: Vitest 5 + Testing Library for pure logic (money, dates, booking rules, Zod schemas, mock API) and client components, Playwright for pages and the browse → book → lookup flow. Use when writing or fixing tests, adding a feature that needs coverage, or a test run fails."
---

# Testing

## Which tool for what

| What | Tool | Where |
| --- | --- | --- |
| `src/lib/**` logic: money, dates, booking rules, validation | Vitest | next to the file, `*.test.ts` |
| Mock API behaviour (filters, sort, booking rules, seats) | Vitest | `src/lib/api/mock/*.test.ts` |
| Client components (BookingFlow steps, filters, lookup form) | Vitest + Testing Library | next to the component, `*.test.tsx` |
| Pages (async server components), navigation, SEO tags | Playwright | `e2e/*.spec.ts` |

Vitest cannot render async Server Components. Do not try to test a `page.tsx`
in Vitest; move logic out into `src/lib` and test it there, and cover the page
with Playwright.

## Vitest

- Environment `jsdom` for `*.test.tsx`, `node` for pure logic.
- Query by role, label and text, the way a user finds things:
  `getByRole('button', { name: /continue/i })`. Avoid test ids and class names.
- Use `@testing-library/user-event` for typing and clicking, not `fireEvent`.
- Fix "today" in date-dependent tests with `vi.setSystemTime` and a Nepal-time
  date. Booking rules depend on it.
- Money tests check integer results and both currencies, for example
  `multiplyMoney({ amount: 125000, currency: 'NPR' }, 3)`.
- Clear `localStorage` in `beforeEach` for mock booking tests.

## Playwright

- Runs against `npm run build && npm run start` in mock mode
  (`NEXT_PUBLIC_API_MODE=mock`).
- The core spec `e2e/booking.spec.ts`: open a destination → pick a package →
  pick an open departure → set people → fill contact → confirm → see the demo
  banner and booking number → look it up by number and email.
- Also check that past and sold-out departures are visible but cannot be
  chosen, and that the people count cannot go over the cap.
- Use role-based locators (`page.getByRole`). No fixed `waitForTimeout`.
- Add one `@axe-core/playwright` scan per main page if that package is
  installed (ask before adding it).

## When a test fails

Read the failure, find the cause, fix the code or the test for a real reason.
Never delete, skip or loosen a test only to make the run green. If a test is
wrong, say why in the commit.
