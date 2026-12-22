@AGENTS.md

# Rules for Claude Code

`AGENTS.md` (imported above) holds the project notes: public name, WSL and Node,
checks, design tokens and the Next.js 16 warning. The rules below add to it.
Where they are stricter, they win.

## Architecture: browser, Next.js server, backend

- The browser calls only our Next.js server (pages, Server Functions, Route
  Handlers). Only server code calls chautari-backend. No client component imports
  the HTTP API client or knows the backend URL.
- Server-only modules start with `import 'server-only'`: the backend client, the
  session code and the Data Access Layer (DAL). Only these read secret env vars.
- In this Next.js version, Middleware is called **Proxy** (`src/proxy.ts`). Read
  `node_modules/next/dist/docs/app/guides/authentication.md` and
  `.../guides/data-security.md` before writing auth code.

## Sessions and tokens

- Never store tokens in localStorage, sessionStorage, React state, context or
  any client store. Use httpOnly, Secure, SameSite cookies, set and read only on
  the server (`await cookies()`).
- Never send a token or session id to a client component as a prop.

## Authorization

- Every protected page, layout, Server Function and Route Handler checks the
  session **and** the role on the server, through one DAL helper (for example
  `requireRole('superadmin')`). Checking in a layout alone is not enough: a
  Server Function or Route Handler can be called directly, so it checks again.
- Proxy is for optimistic redirects only (cookie present or not). It is never
  the only check.
- Hiding a button is not authorization.

## Input, secrets and data

- Validate all input with Zod on the server, even if the client already
  validated it: form data, search params, route params, JSON bodies.
- No secrets in `NEXT_PUBLIC_` variables. Anything `NEXT_PUBLIC_` is public.
- No sensitive data (tokens, passwords, emails, phone numbers, booking
  contacts) in logs, URLs, query strings or error messages shown to users.
- Prices and totals always come from the server. The client may show a
  preview, but what is stored and charged is worked out on the server.
- Server code passes the client only the fields it needs (DTOs), never whole
  backend records.

## Code and UI

- Reuse existing components (`src/components/ui`, `layout`, …) and the
  `@theme` tokens in `src/app/globals.css`. TypeScript strict; no `any`, no
  `@ts-ignore`, no disabled lint rules.
- Every screen has loading, empty, error and success states, works with the
  keyboard, and has a mobile layout.
- Public text goes through `src/i18n`. Content the admin panel will manage
  comes from the API, not from code.

## Workflow

- Use the superpowers skills for planning (brainstorming, writing-plans), TDD
  (test-driven-development) and verification (verification-before-completion),
  and the `frontend-design` / project skills for UI, when they are available.
- Before saying a step is done, run `npm run lint`, `npm run typecheck`,
  `npm test` and `npm run build` (and `npm run e2e` when pages change), and
  report what each printed.
