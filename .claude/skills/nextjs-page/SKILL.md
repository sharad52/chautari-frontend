---
name: nextjs-page
description: "How to add or change a route in Chautari's Next.js 16 App Router (src/app): server components that fetch through getApi(), awaited params and searchParams, generateMetadata, generateStaticParams, notFound, loading/error files, GET-form filters and client islands. Use when creating or editing any page.tsx, layout.tsx, route segment, metadata, sitemap or robots file."
---

# Adding a page (Next.js 16 App Router)

Read `docs/plan.md` sections 2, 4 and 5 first if you have not already.

## Rules that Next.js 16 enforces

- `params` and `searchParams` are **Promises**. Await them in the page and in
  `generateMetadata`:

  ```tsx
  type Props = { params: Promise<{ slug: string }> };

  export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { slug } = await params;
    const destination = await getApi().getDestination(slug);
    if (!destination) return {};
    return { title: destination.name, description: destination.summary };
  }

  export default async function DestinationPage({ params }: Props) {
    const { slug } = await params;
    const destination = await getApi().getDestination(slug);
    if (!destination) notFound();
    return <DestinationView destination={destination} />;
  }
  ```

- `next lint` no longer exists, and `next build` does not lint. Run
  `npm run lint` yourself (see the `phase-check` skill).
- Turbopack is the default bundler. Do not add webpack config.

## Project rules

- **Server components by default.** Pages fetch data only through
  `getApi()` from `@/lib/api`. Never import from `@/lib/mock-data` (lint blocks
  it) and never call `fetch` to the backend directly in a page.
- **One call per page.** Use the joined view types (`DestinationDetail`,
  `PackageDetail`, `GuideDetail`). If a page needs a new join, add it to the API
  layer (see the `api-layer` skill), not as several calls in the page.
- **Missing data:** an API `null` becomes `notFound()`. An `ApiError` is left to
  bubble up to the nearest `error.tsx`.
- **Detail pages** export `generateStaticParams` using the `list…Slugs()`
  methods, so mock mode builds them as static pages.
- **Client islands only where needed:** BookingFlow, booking lookup, RouteMap,
  the mobile nav toggle and filter auto-submit. Put `'use client'` on the
  smallest component that needs it and pass it plain serializable props.
  Never put `'use client'` on a page file.
- **Filters are plain GET forms** (`<form method="get">`) that work with no
  JavaScript. Read the values from `searchParams`, validate them with the Zod
  schema in `src/lib/validation/`, and ignore invalid values instead of
  throwing. A client component may add auto-submit on change on top.
- **Text:** every UI string comes from the dictionary
  (`getDictionary('en')` from `@/i18n`). Destination or package content comes
  from the data. No hard-coded English in JSX.
- **Dates and money:** use `formatDate` (Asia/Kathmandu) and `formatMoney` from
  `src/lib`. Never use `toLocaleString` directly on a price.
- **Cache Components stay off** for now. Do not add `'use cache'`.

## Files to create for a new route segment

| File | When |
| --- | --- |
| `page.tsx` | always |
| `loading.tsx` | only above statically generated pages; use a skeleton the same size as the content. Never above a page rendered per request (searchParams, GET filters, booking): its content then streams behind a script and stays hidden with JavaScript off. A root `app/loading.tsx` covers every page, so there is none. `e2e/no-js.spec.ts` checks this. |
| `error.tsx` | only if this segment needs a different message than the root one (it must be a client component) |
| `not-found.tsx` | only if the root one is not good enough |

## Metadata and SEO

- Every dynamic page has `generateMetadata` with a title and description.
  `metadataBase` is set once in the root layout from `NEXT_PUBLIC_SITE_URL`.
- Add new public routes to `src/app/sitemap.ts`.
- Booking pages (`/packages/[slug]/book`, `/bookings/lookup`) set
  `robots: { index: false }`.

## Page structure

- Inside the root layout's `<main id="main">`: breadcrumbs (on detail pages),
  then one `h1`, then sections with `h2`.
- Use the `frontend-design` skill for styling and the `a11y-review` skill
  before you finish.
- Add or update a Playwright test for the page (see `frontend-testing`).
