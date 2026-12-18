# chautari-frontend

Trekking and tourism platform for Nepal: explore destinations, routes, local guides and transparent pricing for each destination.

Built with Next.js 16 (App Router), React 19, Tailwind CSS 4 and TypeScript. See [`docs/plan.md`](docs/plan.md) for the plan and its phases.

## Run it

Needs Node 24.15 or newer. On this machine, run npm inside WSL (`nvm use 24`).

```sh
npm install
cp .env.example .env.local   # optional: every value has a default
npm run dev                  # http://localhost:3000
```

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
