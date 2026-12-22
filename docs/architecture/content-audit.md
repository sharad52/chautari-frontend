# Content audit

Snapshot of `master` at `94a5577` (2026-12-22): what the site has today, and
where each piece of hardcoded content should live once the admin panel makes
it dynamic. Read with [auth-and-admin.md](auth-and-admin.md).

## Stack

- Next.js 16.5.3, App Router only, React 19.3, TypeScript 6 strict
  (`noUncheckedIndexedAccess`), Zod 4, Tailwind 4.3 (`@theme` tokens in
  `src/app/globals.css`), Astryx 0.7.28 theme in `src/themes`, Leaflet maps.
- Pages are Server Components that call `getApi()` (`src/lib/api`): a mock
  implementation (in memory, bookings in `localStorage`) or an HTTP client,
  picked by `NEXT_PUBLIC_API_MODE`. Six pages use `revalidate = 3600` and
  `generateStaticParams`.
- No auth: no sessions, cookies, Server Actions, Route Handlers, `proxy.ts` or
  `server-only` modules.
- Tests: 16 Vitest files (79 tests), 14 Playwright specs (144 tests).

## Hardcoded content and its future entity

| Content | Where it is now | Entity |
|---|---|---|
| Regions (5) | `src/lib/mock-data/regions.ts` | Region |
| Destinations (6), reference routes, coordinates, best seasons | `src/lib/mock-data/destinations.ts` | Destination, Route |
| Packages (12), prices, inclusions, itineraries | `src/lib/mock-data/packages.ts` | Package, Route |
| Departures (generated relative to today) | `src/lib/mock-data/packages.ts`, `src/lib/api/mock/catalog.ts` | Departure |
| Agencies and guides | `src/lib/mock-data/people.ts` | Guide (Agency: see open questions) |
| Destination photos, hero photo, credits | `src/content/photos.ts`, `src/assets/photos/*.jpg` | Media |
| Hero text, popular searches | `src/i18n/en.ts` `home.hero`, `src/content/home.ts` | HomepageSection `hero` |
| Value props, how booking works, guides call-out | `src/i18n/en.ts` `home.values`, `home.steps`, `home.guides` | HomepageSection |
| Main navigation | `src/components/layout/navItems.ts`, `en.ts` `nav` | Stays in code (routes are code) |
| Footer about text, sample notice | `en.ts` `footer` | SiteSettings |
| Site name, tagline, SEO description | `en.ts` `site`, `src/app/layout.tsx`, `src/app/opengraph-image.tsx` | SiteSettings |
| Contact details, social links | `.env` `NEXT_PUBLIC_CONTACT_*`, `NEXT_PUBLIC_*_URL` via `src/lib/contact-env.ts` | SiteSettings |
| Contact page text, form topics, emergency numbers | `en.ts` `contact` | SiteSettings (numbers), code (labels) |
| Season descriptions | `en.ts` `whenToGo.seasons`, `src/lib/seasons.ts` | Stays in code for now |
| FAQs | none | FAQ (new) |
| Testimonials | none | Testimonial (new) |
| About, terms, privacy pages | none | Page (new) |

UI wording (buttons, errors, units, form labels) stays in `src/i18n/en.ts`.
Only editorial copy moves to the admin panel.

## Gaps against the new rules (CLAUDE.md)

1. The browser calls the API: `BookingWizard` and `BookingLookup` are client
   components that call `getApi()`, and the backend URL is `NEXT_PUBLIC_`.
2. Demo bookings are in `localStorage`; the booking draft, with contact
   details, is in `sessionStorage` (`src/lib/booking-draft.ts`).
3. Booking totals are worked out in the browser (`multiplyMoney` in
   `PeopleStep`, `BookingSidebar`, `BookingWizard`).
4. Pages are cached for an hour, so admin edits need on-demand revalidation.
5. Contact settings are `NEXT_PUBLIC_` values inlined at build time.
6. Photos are static imports; uploaded media needs `images.remotePatterns`.
