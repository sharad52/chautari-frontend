# Chautari frontend: plan

Status: **approved 2026-12-18. Phases 1–6 done (2026-12-18).**

## 1. What is here now

The repo has only `README.md`, `LICENSE`, a Node `.gitignore` and one commit
("Initial commit"). The remote is `git@github.com:sharad52/chautari-frontend.git`.
So we start from scratch with `create-next-app`.

Versions checked on npm and in the Next.js docs today (2026-12-18):

| Package                               | Version                                               |
| ------------------------------------- | ----------------------------------------------------- |
| next                                  | 16.5.x (App Router, Turbopack is the default bundler) |
| react / react-dom                     | 19.3.x                                                |
| tailwindcss                           | 4.3.x (CSS-first config with `@theme`)                |
| zod                                   | 4.x                                                   |
| react-hook-form / @hookform/resolvers | 7.x / 7.x                                             |
| leaflet / react-leaflet               | 1.9.4 / 5.x                                           |
| vitest / @testing-library/react       | 5.x / 16.x                                            |
| @playwright/test                      | 1.66.x                                                |
| eslint / prettier                     | 10.x (flat config) / 3.x                              |

Next.js 16 points that shape the code:

- `params` and `searchParams` are Promises and must be awaited, including in
  `generateMetadata`.
- `next lint` was removed. The lint script calls `eslint` directly, and
  `next build` no longer runs it, so every phase runs lint as its own step.
- Vitest cannot render async Server Components. Unit tests cover pure logic and
  client components. Playwright covers the pages themselves.

## 2. Folder structure

```
chautari-frontend/
├─ docs/
│  ├─ plan.md                  this file
│  └─ api-contract.md          (end) every endpoint the backend must provide
├─ e2e/
│  └─ booking.spec.ts          Playwright: browse → book → lookup
├─ public/                     favicon and OG fallback image (self-made, no hotlinks)
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx            html shell, fonts, header, footer, skip link
│  │  ├─ page.tsx              home: search, popular destinations, regions
│  │  ├─ loading.tsx  error.tsx  not-found.tsx
│  │  ├─ sitemap.ts  robots.ts  opengraph-image.tsx
│  │  ├─ destinations/
│  │  │  ├─ page.tsx           filters and sort (read from searchParams)
│  │  │  └─ [slug]/page.tsx    Overview, Route, Packages, Guides
│  │  ├─ packages/[slug]/
│  │  │  ├─ page.tsx           price, agency, inclusions, days, guide, dates
│  │  │  └─ book/page.tsx      booking flow (client island inside a server page)
│  │  ├─ bookings/lookup/page.tsx
│  │  └─ guides/
│  │     ├─ page.tsx           filter by destination and language
│  │     └─ [slug]/page.tsx
│  ├─ components/
│  │  ├─ layout/               Header, Footer, SkipLink, Breadcrumbs
│  │  ├─ ui/                   Button, Badge, Card, Field, Select, EmptyState,
│  │  │                        ErrorState, PhotoPlaceholder
│  │  ├─ destinations/         DestinationCard, DestinationFilters, RegionList
│  │  ├─ packages/             PackageCard, PriceTag, DayPlan, DepartureList
│  │  ├─ booking/              BookingFlow (client), steps, BookingConfirmation
│  │  ├─ guides/               GuideCard, GuideFilters
│  │  └─ map/                  RouteMap (client, Leaflet), RouteMapLazy wrapper
│  ├─ lib/
│  │  ├─ api/
│  │  │  ├─ types.ts           the ChautariApi interface plus query and error types
│  │  │  ├─ index.ts           getApi(): picks mock or http from the env var
│  │  │  ├─ mock/              mock implementation (catalog in memory,
│  │  │  │                     bookings in localStorage)
│  │  │  └─ http/              fetch implementation for chautari-backend
│  │  ├─ mock-data/            sample data; only lib/api/mock may import it
│  │  ├─ money.ts              formatMoney, multiplyMoney (integer only)
│  │  ├─ dates.ts              isPast, formatDate (Asia/Kathmandu)
│  │  ├─ booking-rules.ts      canBook(departure, people, today)
│  │  ├─ validation/           Zod schemas (booking form, lookup, filters)
│  │  └─ env.ts                reads and checks env vars with Zod
│  ├─ i18n/
│  │  ├─ en.ts                 all UI text, grouped by page or feature
│  │  └─ index.ts              getDictionary(locale), currently 'en' only
│  └─ types/
│     └─ domain.ts             Region, Destination, RouteDay, Agency, Guide,
│                              Package, Departure, Booking, Money
├─ .env.example
├─ eslint.config.mjs  prettier.config.mjs  vitest.config.mts  playwright.config.ts
└─ README.md
```

An ESLint `no-restricted-imports` rule blocks `@/lib/mock-data` everywhere
except `src/lib/api/mock/**`. That makes "pages only use the API layer" a rule
that lint enforces.

## 3. Data types (`src/types/domain.ts`)

```ts
type CurrencyCode = 'NPR' | 'USD';
interface Money {
  amount: number;
  currency: CurrencyCode;
} // integer, minor units (paisa / cents)

type Difficulty = 'easy' | 'moderate' | 'challenging' | 'strenuous';

interface Region {
  id;
  slug;
  name;
  summary;
}

interface Destination {
  id;
  slug;
  name;
  regionId;
  summary;
  overview; // short and long text
  difficulty: Difficulty;
  typicalDays: { min: number; max: number };
  maxAltitudeM: number;
  bestSeasons: string[]; // e.g. ['spring', 'autumn']
  startPoint;
  endPoint;
  route: RouteDay[]; // reference route for the map
  fromPrice: Money | null; // cheapest package, filled in by the API
}

interface RouteDay {
  day: number;
  title;
  description;
  from;
  to;
  altitudeM: number;
  walkingHours?: number;
  coords: [lat: number, lng: number]; // end point of that day, used by the map
}

interface Agency {
  id;
  slug;
  name;
  about;
  basedIn;
  contactNote;
  isSample: true;
}

interface Guide {
  id;
  slug;
  name;
  bio;
  languages: string[]; // ISO 639-1 codes, e.g. 'en', 'ne', 'de'
  destinationIds: string[];
  yearsExperience: number;
  agencyId: string | null;
  isSample: true;
}

interface Package {
  id;
  slug;
  title;
  destinationId;
  agencyId;
  guideId: string | null;
  durationDays: number;
  pricePerPerson: Money; // in the package's own currency, never converted
  groupSize: { min: number; max: number };
  included: string[];
  notIncluded: string[];
  itinerary: RouteDay[]; // day-by-day plan for this package
}

interface Departure {
  id;
  packageId;
  startDate: string; // ISO date 'YYYY-MM-DD', Nepal time
  seatsTotal: number;
  seatsLeft: number;
  status: 'open' | 'sold_out' | 'cancelled';
}

type BookingStatus = 'pending_confirmation' | 'confirmed' | 'declined' | 'cancelled';

interface Booking {
  bookingNumber: string; // e.g. 'CH-7K3M9Q'
  packageId;
  departureId;
  people: number;
  total: Money; // pricePerPerson × people, worked out by the API
  contact: { name; email; phone; nationality; note?: string };
  status: BookingStatus;
  createdAt: string; // ISO timestamp
  isDemo: boolean; // true for mock-mode bookings
}
```

Relations: a Region has many Destinations, a Destination has many Packages,
a Package belongs to one Agency, can have one assigned Guide and has many
Departures. Bookings never hold passport or card fields.

Pages use view types that join this data, such as `PackageDetail` (package +
agency + guide + destination + departures). That way a page needs one call,
not several.

## 4. API interface (`src/lib/api/types.ts`)

```ts
interface DestinationQuery {
  region?: string; // region slug
  difficulty?: Difficulty;
  minDays?: number;
  maxDays?: number;
  budgetMax?: Money; // matches packages in that same currency only
  q?: string; // free-text search (home page)
  sort?: 'popular' | 'price-asc' | 'price-desc' | 'days-asc' | 'days-desc' | 'name';
}

interface GuideQuery {
  destination?: string;
  language?: string;
}

interface CreateBookingInput {
  packageSlug: string;
  departureId: string;
  people: number;
  contact: { name; email; phone; nationality; note?: string };
}

interface ChautariApi {
  listRegions(): Promise<Region[]>;
  listDestinations(q?: DestinationQuery): Promise<Destination[]>;
  getDestination(slug: string): Promise<DestinationDetail | null>; // + region, packages, guides
  getPackage(slug: string): Promise<PackageDetail | null>; // + agency, guide, departures
  listPackageSlugs(): Promise<string[]>; // for the sitemap and static params
  listGuides(q?: GuideQuery): Promise<Guide[]>;
  getGuide(slug: string): Promise<GuideDetail | null>; // + destinations
  createBooking(input: CreateBookingInput): Promise<Booking>;
  lookupBooking(input: { bookingNumber: string; email: string }): Promise<Booking | null>;
}
```

- Errors: the API layer throws `ApiError { code: 'not_found' | 'validation' |
'sold_out' | 'not_enough_seats' | 'past_departure' | 'network' | 'server' }`.
  A missing slug returns `null`, which the page turns into `notFound()`.
- Selection: `NEXT_PUBLIC_API_MODE=mock|http` (default `mock`) and
  `NEXT_PUBLIC_API_BASE_URL`. These are `NEXT_PUBLIC_` because booking calls
  run in the browser. `getApi()` is the only place that knows which one is in use.
- Mock mode: catalog data is held in memory and can be used from server or
  client. Bookings are saved in `localStorage` under `chautari:demo-bookings`,
  so `createBooking` and `lookupBooking` run only in the browser. Seats left
  for a departure = sample seats minus demo bookings in this browser. Every
  demo booking has `isDemo: true` and a "Demo booking, not sent to any agency"
  banner.
- HTTP mode: REST over `fetch` (for example `GET /destinations?region=…`,
  `POST /bookings`, `POST /bookings/lookup`). Lookup is a **POST with a JSON
  body**, so an email address never appears in a URL. The full list goes in
  `docs/api-contract.md`.
- Booking rules are checked twice. The form checks them (Zod +
  `booking-rules.ts`), and the API implementation checks them again, because
  the real backend has the final say.

## 5. Key decisions

- **Rendering:** server components fetch through `getApi()`. Detail pages use
  `generateStaticParams`, so in mock mode they are static and fast on slow
  connections. Filters are plain GET forms that work without JavaScript, with a
  small client enhancement on top. Cache Components stays **off** for now to
  keep the data flow simple. It can be turned on once the real backend exists.
- **Client islands only:** BookingFlow, booking lookup, RouteMap, the mobile
  nav toggle and filter auto-submit.
- **Booking date choice:** a list of departures as radio cards, not a free date
  picker. Past, cancelled and sold-out departures show but cannot be chosen.
  The people count is capped at `min(seatsLeft, groupSize.max)`. The total
  updates with integer math.
- **Map:** `react-leaflet` loaded with `next/dynamic({ ssr: false })` from a
  client wrapper, and only when the Route section is visible. The text route
  list always shows, so the page works without the map. The tile URL can be
  set by env var, with OSM attribution.
- **Design:** warm stone, pipal-leaf green, marigold and brick-red tokens in
  Tailwind v4 `@theme`. A small "chautari" motif (stone platform + tree) is used
  for the logo, empty states and photo placeholders, all as inline SVG.
  Self-hosted fonts through `next/font`. Contrast at least WCAG AA.
- **Text:** all UI strings live in `src/i18n/en.ts`, keyed by feature, so
  `ne.ts` can be added later. Sample-data content (destination text) stays in
  the data, with plain English fields. A later version can add per-locale fields.
- **Sample data:** 6 destinations, 2 to 3 packages each, mixed NPR and USD
  prices, invented agencies and guides with `isSample: true` and a visible
  "Sample data" badge. No reviews, ratings or licence numbers.
- **SEO:** `metadataBase` from `NEXT_PUBLIC_SITE_URL`, `generateMetadata` on
  every dynamic page, `sitemap.ts`, `robots.ts`, and a generated
  `opengraph-image`. Booking pages are `noindex`.

## 6. Phases

1. Project setup, layout, header, footer, design tokens
2. Types, sample data, API layer (with unit tests for money, rules and the mock API)
3. Destinations list and destination page
4. Package page and booking flow (plus the Playwright booking test)
5. Guides
6. Home page, search metadata, accessibility and speed check, README, api-contract.md

After each phase: `npm run lint`, `npm run typecheck`, `npm test`,
`npm run build` (and `npm run e2e` from phase 4), then a commit and a stop.

### Changes after the phases

- **2026-12-25, header Log in.** The signed-out Log in button goes straight
  to `/login` instead of opening a menu with Log in and Create an account
  (the login page already links to signup). The optional staff link
  (`SHOW_ADMIN_LOGIN_LINK`) moved to the login page. Details:
  `docs/architecture/auth-and-admin.md` §3, "Public".
- **2026-12-25, starting content instead of sample data.** Every "Sample
  data" badge, the guide and contact sample notes, "(sample)" in agency notes
  and the footer's early-version notice are gone; the content stays and is the
  owner's to edit once the backend holds it.
- **2026-12-25, the owner's photos.** The Wikimedia Commons photos and their
  credits are gone; every photo is now the owner's own (all rights the
  owner's), so none carries a credit. The home hero, Annapurna Base Camp and
  Langtang use them; destinations without one show PhotoPlaceholder.
  `npm run seed:export` writes the mock's content to
  `docs/handoff/seed/content.json` for the backend's `chautari seed`; a test
  fails if the file and the mock drift apart (`docs/handoff/seed/README.md`).
- **2026-12-25, page videos instead of header photos.** Photos in the menu
  page headers did not work (portrait phone photos cropped to a band, then
  a photo panel beside the text), so the headers stay stone, are shorter,
  and show a Watch button beside the title. It plays a YouTube video in a
  pop-up (`VideoButton`, Astryx Dialog) without leaving the page; with
  JavaScript off it opens YouTube. Site settings hold `pageVideos` (one
  optional `{ youtubeId, title }` per menu page). The owner edits them at
  /admin/videos ("Page videos" in the admin menu under Website), pasting a
  link; only the id is stored, and Site settings send the stored videos back
  untouched. The player comes from youtube-nocookie.com, the one host
  `frame-src` allows, and loads only when the button is pressed. The seed's
  videos are stand-ins by other trekkers, for the owner to replace.
- **2026-12-25, admin list filters on phones.** Each filter in the shared
  list toolbar (packages, destinations, bookings, …) takes a full row on
  phones; before, the Status select shrank until its choice could not be
  read.

## 6a. Project skills (`.claude/skills/`)

Each phase follows these skills, so the rules above are applied the same way
every time. See `.claude/skills/README.md`.

| Phase                      | Skills                                                  |
| -------------------------- | ------------------------------------------------------- |
| 1. Setup, layout, tokens   | frontend-design, nextjs-page, ui-component, a11y-review |
| 2. Types, data, API layer  | api-layer, frontend-testing                             |
| 3. Destinations            | nextjs-page, ui-component, frontend-design, api-layer   |
| 4. Package and booking     | nextjs-page, ui-component, api-layer, frontend-testing  |
| 5. Guides                  | nextjs-page, ui-component                               |
| 6. Home, SEO, checks, docs | nextjs-page, a11y-review, api-layer (contract)          |
| End of every phase         | phase-check                                             |

## 7. Open points for you

1. **Node and where to run it.** Windows has Node 24.12. The Ubuntu WSL distro
   has no Node on its PATH. Vitest 5 needs Node ≥ 24.15. Also, `npm install`
   and file watching across the `\\wsl.localhost` share are slow and can be
   unreliable. Suggestion: install Node 24 LTS (latest) inside WSL (e.g. with
   nvm) and run npm there, and I will call it with `wsl.exe`. Or you can
   upgrade Windows Node to ≥ 24.15 and accept the slower share.
2. **Git ownership warning.** Git on Windows says the repo has "dubious
   ownership". I plan to pass `-c safe.directory=…` on each git command and
   not change your global git config. Tell me if you would rather add it
   globally yourself.
3. Is the `src/` directory OK? It is not the create-next-app default, but your
   brief names `src/lib/api`.
