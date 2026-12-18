# chautari-frontend

Trekking and tourism platform for Nepal: explore destinations, routes, local guides and transparent pricing for each destination.

The site is called **himalayanstoriestrek**. "Chautari" is only the internal project name (repository, API types, storage keys).

Built with Next.js 16 (App Router), React 19, Tailwind CSS 4 and TypeScript. See [`docs/plan.md`](docs/plan.md) for the plan and its phases.

> This is an early version. Agencies, guides and prices are **sample data**, marked as such on every page, and bookings are **demos** kept in your browser and not sent to any agency.

## What it does

| Page                        | What you can do                                                                                                                                      |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                         | Search treks, see popular destinations, regions and how booking works                                                                                |
| `/destinations`             | Filter by text, region, difficulty, number of days and budget per person (in one currency, never converted); sort by popularity, price, days or name |
| `/destinations/[slug]`      | Key facts, route day by day with an OpenStreetMap route map, packages from local agencies, guides                                                    |
| `/packages`                 | Every package, soonest departure first                                                                                                               |
| `/when-to-go`               | Seasons, and the best ones for each trek                                                                                                             |
| `/packages/[slug]`          | Price per person, what is and is not included, the itinerary, and every departure with its state (open, departed, sold out, cancelled)               |
| `/packages/[slug]/book`     | Book in four steps: date, people, contact details, check and confirm. Gives a booking number                                                         |
| `/bookings/lookup`          | Find a booking with its number and email (the email is sent in a POST body, never in a URL)                                                          |
| `/guides`, `/guides/[slug]` | Guides by destination and language, with their agency, packages and destinations                                                                     |

Filters are plain GET forms: they work with JavaScript off and the URL can be shared. Booking needs JavaScript and says so when it is off.

## Run it

Needs Node 24.15 or newer. On this machine, run npm inside WSL (`nvm use 24`).

```sh
npm install
cp .env.example .env.local   # optional: every value has a default
npm run dev                  # http://localhost:3000
```

### Settings (`.env.local`)

| Variable                   | Default                                          | What it does                                             |
| -------------------------- | ------------------------------------------------ | -------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`     | `http://localhost:3000`                          | Canonical links, sitemap, robots.txt and share images    |
| `NEXT_PUBLIC_API_MODE`     | `mock`                                           | `mock`: built-in sample data. `http`: `chautari-backend` |
| `NEXT_PUBLIC_API_BASE_URL` | (empty)                                          | Backend base URL; required in `http` mode                |
| `NEXT_PUBLIC_MAP_TILE_URL` | `https://tile.openstreetmap.org/{z}/{x}/{y}.png` | Map tiles. Use your own tile provider for real traffic   |

In `mock` mode, bookings are stored in the browser's `localStorage` under `chautari:demo-bookings`. The backend must provide what [`docs/api-contract.md`](docs/api-contract.md) describes.

## Checks

```sh
npm run lint        # ESLint (next build does not lint)
npm run typecheck   # route types + tsc
npm test            # Vitest unit and component tests
npm run build       # production build
npm run contrast    # WCAG contrast of the design tokens
npm run format      # Prettier
npm run e2e         # Playwright: builds, starts on :3100 in mock mode, runs e2e/
```

Before the first `npm run e2e`, install the browser: `npx playwright install chromium`.
On WSL or Linux, Chromium also needs system libraries:
`sudo npx playwright install-deps chromium`.

The e2e tests run on a desktop and a mobile viewport and cover the browse → book → look up flow, the booking rules, the guides, the filters with JavaScript off, one `h1` and a unique title per page, no sideways scroll at 320px, and the sitemap, robots.txt, canonical links and share image.

## Project layout

```text
src/
  app/              routes, metadata, sitemap.ts, robots.ts, opengraph-image.tsx
  components/       ui, layout, destinations, packages, booking, guides, map
  content/          home page content and photo credits
  i18n/en.ts        every piece of UI text
  lib/
    api/            ChautariApi interface; mock/ (sample data) and http/ (backend)
    mock-data/      sample regions, destinations, agencies, guides, packages
    validation/     Zod schemas and URL filter parsing
    money.ts        integer minor units, never converted
    dates.ts        'YYYY-MM-DD' in Nepal time
    booking-rules.ts
e2e/                Playwright specs
docs/               plan.md, api-contract.md
.claude/skills/     project rules for pages, components, API, design and tests
```

Pages get data only through `getApi()` from `src/lib/api`. Colors come only from the `@theme` tokens in `src/app/globals.css`.

## Photos and map data

Destination photos are from Wikimedia Commons under CC BY-SA. Each photo shows its credit, and `src/content/photos.ts` lists them all. They are placeholders to be replaced with your own. Map data © OpenStreetMap contributors.
