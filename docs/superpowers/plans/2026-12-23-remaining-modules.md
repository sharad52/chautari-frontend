# Remaining admin modules (phase f) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every content type on the public site is managed from `/admin`,
built with the destinations pattern, and no public page reads hardcoded
content any more (except booking, which is phase g).

**Architecture:** First turn the destination-only parts (actions, error
mapping, publish panel) into shared parts, without changing behaviour. Then
build each module on them, one commit each, and switch its public pages to
the server API in the same commit. Finish by removing the old sample catalog
from every page outside booking and writing a proof table.

**Tech Stack:** Next.js 16 App Router, Server Actions, Zod 4, Vitest,
Playwright, the mock backend in `src/server/api/mock`.

**Spec:** the phase (f) request ("one commit each, then replace hardcoded
content and give a proof table"), `docs/architecture/admin-module-pattern.md`,
`docs/architecture/auth-and-admin.md` §3, §7 and §9, and
`docs/architecture/content-audit.md`.

## Decisions for you (please approve or change)

| # | Question | My recommendation |
|---|---|---|
| D1 | Copy the destinations code eight times, or share it? | **Share.** Task 0 turns the actions, error mapping and Publish panel into generic parts. The destinations tests must stay green, so nothing changes for you. |
| D2 | How you type a package price | **In normal units with a currency picker:** "1250" or "1,250.50" with USD, or "185000" with NPR. The server turns the text into whole cents or paisa by reading the digits, never through floating point, and shows it back with `formatMoney`. NPR and USD only, as the contract says. Prices are never converted between currencies. |
| D3 | Departures (dates and seats) | **Inside the package edit screen,** in a "Dates" section. Each date is saved on its own (add, edit seats, close, cancel). A date with bookings cannot be deleted, only closed or cancelled. Cancelling asks for the password again. |
| D4 | Route itinerary editor | **A list of days** (title, description, overnight place, altitude, optional map point as two number fields), with Move up, Move down and Remove like the gallery. The day numbers renumber themselves. A map preview under the list uses the existing route map. No dragging on a map. |
| D5 | Header and footer links | **The header menu stays in code** (it is the site's routes). From Site settings you edit the footer links, footer text, contact details, social links, emergency numbers, regions and the site notice. The contract's `navLinks` field stays but is not shown until you want header links you can edit. |
| D6 | Sample content for the new types | **None.** No testimonials, ever, unless you write them (no fake reviews). No About, Terms or Privacy text: those pages answer "not found" until you publish them. The home page hides the testimonials and FAQ sections while they are empty. |
| D7 | Where the FAQs show | Each FAQ is already scoped in the contract: everywhere, one destination or one package. **Destination and package FAQs show on those pages; general ones on the home page FAQ section** (you choose which, in order) **and a new `/faqs` page** listing every general FAQ by category. The route map has no `/faqs` yet; I would add it and reserve the slug. |
| D8 | Not in this phase | Bookings, Payments and Visitors are phase (g). **Audit log and My security** (change password, reset the authenticator, sign out other sessions) were not in the (f) request. I suggest phase (h), next to the security review. |
| D9 | When I stop | **Run through all modules,** one commit each, and stop at the end with the proof table. I stop earlier only if something needs your decision. |

## Global Constraints

- Every Server Action: `assertSameOrigin()` → Zod on ids and versions →
  `requireSuperadmin(path)` → Zod on every field → the endpoint in
  `auth-and-admin.md` §9 → `revalidatePath` on the public pages it affects.
- Fields a form does not edit come from a fresh `GET`, never from the browser.
- Every failure keeps what the owner typed. 409 `version_conflict` shows the
  conflict banner; 422 field paths map onto the form's input names.
- Money: integer minor units everywhere (`moneySchema`, `priceSchema`);
  `NPR` and `USD` only; never converted; always shown with `formatMoney`.
- URLs from the admin: `safeUrlSchema` (https or a site path) and
  `httpsUrlSchema` (social links). `javascript:`, `data:`, `vbscript:` and
  protocol-relative `//host` are refused on the server and again when rendering.
- Guides: licence number and private contact details never leave admin
  responses. `publicGuideSchema` is strict, so a public response containing them
  fails to parse.
- Images: JPEG, PNG, WebP, AVIF, ≤ 10 MB, no SVG, alt 5–200 characters.
- Delete: only when never published and nothing depends on it, after
  re-auth. Otherwise explain why and offer Archive.
- Public text through `src/i18n/en.ts`; colours only from `@theme` tokens.
- Each screen: loading, empty, error and success states, keyboard access,
  mobile layout; screenshots at 375px and 1280px before each commit.
- Before each commit: lint, typecheck, test, build, and the e2e specs for the
  pages that changed; the full e2e run in three batches before the last commit.

## Review Focus

1. **A price typed as "1,250.5" or "1250.505":** "1,250.5" is stored as
   125050 cents. "1250.505" is refused with "Use at most 2 decimals", not
   rounded. NPR is handled the same way: the contract stores NPR in paisa,
   and the form takes at most 2 decimals. Tested in Task 3.
2. **A guide's private phone number appearing on the public site:** the mock
   public API strips it; `publicGuideSchema` (strict) throws if it leaks; an
   e2e test reads the public guide HTML for the seeded number. Task 2.
3. **A footer link set to `javascript:alert(1)` or `//evil.example`:** 422 on
   save; the footer renderer also drops anything not https or internal.
   Task 8.
4. **Removing a region that destinations use, or an image that a package
   uses:** 409 `in_use` with a message that names what uses it, and nothing is
   removed. Tasks 5 and 8.
5. **Two people reordering FAQs or homepage sections at once:** reorder sends
   the version; a stale one gets the conflict message and the list reloads,
   and no order is lost silently. Tasks 7 and 9.

---

### Task 0: Shared parts from the destinations module

**Files:**
- Create: `src/server/admin/content-actions.ts` (+ test)
- Create: `src/components/admin/content/PublishPanel.tsx`, `ConflictBanner.tsx` (moved)
- Modify: `src/server/admin/destination-save.ts`, `src/app/admin/(panel)/destinations/actions.ts`, `src/components/admin/destinations/*`

**Interfaces (produced):**
- `runSave<V, I, A>({ form, path, parse, crud, carryOf, emptyValues, slugsOf, editPath, publicPaths, messages })` → returns the form state, or redirects on success.
- `runStatusChange({ form, crud, editPath, publicPaths, messages })` and `runDelete({ form, crud, listPath, messages })`.
- `saveErrorState(err, values, latest, { toFormValues, schema, messages })`.
- `PublishPanel` takes `{ statusAction, deleteAction, labels }` as props instead of importing destination actions.

- [ ] Move the logic, keeping the destination tests unchanged; they must pass as before.
- [ ] `content-actions.test.ts`: the seven-step order (Origin check before the session, session before the backend), carry-over from a fresh `GET`, revalidation of old and new paths. These are the destination action tests made generic.
- [ ] Commit: "Share the admin save, status and delete logic between modules".

### Task 1: Routes

**Files:** `src/lib/admin/route-form.ts`, `src/server/admin/routes.ts`, `src/app/admin/(panel)/routes/{page,loading,new/page,[id]/page,actions}.tsx`, `src/components/admin/routes/{RouteForm,DaysField}.tsx`, `e2e/admin-routes.spec.ts`.

- Sections: Basics (name, slug, destination, summary, distance), Days (D4), Publish.
- Days: names `days.N.title` and so on; renumbered on move; at most 60 days; a point is both numbers or neither.
- Public effect: a destination's route section and package itineraries.
  Revalidate `/destinations/{slug}` of its destination and the packages that use it.
- Delete is blocked while a destination or package uses the route (409 `in_use`).
- Tests: parse (renumbering, half a coordinate refused, 61 days refused);
  e2e: create a route, move day 3 up, publish, attach it to a draft
  destination, see it on that destination's preview.

### Task 2: Guides

**Files:** `guide-form.ts`, `src/server/admin/guides.ts`, `src/app/admin/(panel)/guides/**`, `src/server/public/guides.ts`, public `/guides` and `/guides/[slug]` switched to the server API, `e2e/admin-guides.spec.ts`.

- Sections: Basics (name, slug, photo), About (bio as rich text, languages, years, destinations), Availability, **Private** (licence number, phone, email), with a note: "Only you see these. They are never shown on the site."
- Public DTO built only from `publicGuideSchema` fields.
- Tests: the public DTO has no `licenceNumber` or `contact` keys;
  e2e: set a phone number, publish, the public page's HTML does not contain
  it; `/guides` lists only published guides.

### Task 3: Packages and departures

**Files:** `package-form.ts`, `src/lib/money-input.ts` (+ test), `src/server/admin/packages.ts`, `src/app/admin/(panel)/packages/**`, `src/components/admin/packages/{PackageForm,DeparturesSection}.tsx`, server API: `departures.list/create/update/remove` in `types.ts`, mock and http, `src/server/public/packages.ts`, public `/packages` and `/packages/[slug]` switched, `e2e/admin-packages.spec.ts`.

- `parseMoneyInput(text, currency)` returns `{ ok, amount }` (integer minor
  units) or an error code: `format`, `decimals`, `range`. It reads the digits
  as text and never uses `parseFloat`.
- Sections: Basics (title, slug, destination, route, duration), Price and
  group (price, currency, group size), What is included (two lists),
  Cancellation policy (rich text), Guides (lead first, up to 5), Photo, SEO,
  Dates (D3), Publish.
- Publishing needs a published destination and route (422 `unpublished_dependency`, shown on those fields).
- Revalidate `/packages`, `/packages/{slug}`, its destination page and `/`.
- Booking pages keep the sample catalog until phase (g); slugs are the same in both, so links keep working.
- Tests: money input (`1,250.50` → 125050; `1250.505` → decimals; `-5`,
  `abc`, `1e3` → format; above the limit → range); the price in the
  submitted form is the parsed integer and a tampered hidden field is
  ignored; e2e: create, add two dates, close one, publish, the public page
  shows the price from the server and only the open date as bookable.

### Task 4: Media library

**Files:** `src/app/admin/(panel)/media/{page,loading,[id]/page,actions}.tsx`, `src/components/admin/media/*`, server API `media.update/remove`.

- Grid or list with search and a "Not used anywhere" filter; upload as in the picker.
- Detail: preview, size and type, default alt, credit (author, licence, https
  source); **"Used on"** lists each item (type, name, link to its edit screen).
- Delete only when it is used nowhere, after re-auth; otherwise the panel names what uses it.
- Tests: usedBy rendered with links; delete hidden and refused (409) when used; e2e: upload, describe it, use it as a destination cover, see "Used on: <destination>", delete refused, remove it from the destination, delete allowed.

### Task 5: Pages (About, Terms, Privacy)

**Files:** `page-form.ts`, `src/app/admin/(panel)/pages/**`, public `src/app/(site)/[pageSlug]/page.tsx` (+ `generateStaticParams`, `notFound` for drafts), sitemap entry.

- Fields: title, slug (reserved slugs refused on the server, listed in the hint), body (rich text), SEO.
- Tests: a reserved slug (`admin`, `packages`) is refused with a field error; a draft page gives 404; e2e: publish "About us" and open `/about-us`.

### Task 6: FAQs

**Files:** `faq-form.ts`, `src/app/admin/(panel)/faqs/**`, reorder action (`PUT /admin/faqs/order` with version), public `/faqs` (D7), server API `faqs.order`.

- Fields: question, answer (rich text), category (booking, payment,
  trekking, safety, other) and where it shows: everywhere, one destination,
  or one package. Destination and package FAQs also show on those pages.
- The list has Move up and Move down; the order saves on "Save order" and
  sends the version.
- Tests: reorder with a stale version gives the conflict message and keeps
  the order on screen; e2e: two FAQs, swap them, `/faqs` shows the new order.

### Task 7: Testimonials

**Files:** `testimonial-form.ts`, `src/app/admin/(panel)/testimonials/**`.

- Fields: name as the traveller agreed it to be shown, country, month and
  year of the trek, destination or package (optional), quote, photo
  (optional), rating (optional, only the one the traveller gave), and
  **consent**: the date it was given and how (email, form, written).
- Publishing without consent is refused (422 on `consent`). The form says
  why: no fake or unconsented reviews.
- Tests: the consent rule; a testimonial shows on the home page only when it is
  published and picked in the Testimonials section.

### Task 8: Site settings

**Files:** `settings-form.ts`, `src/app/admin/(panel)/settings/{page,actions}.tsx`, `src/server/public/settings.ts`; footer, contact page, `SocialLinks`, metadata and OG image switched from `NEXT_PUBLIC_CONTACT_*` and `en.ts` to settings.

- Sections: Site (name, tagline, logo, default SEO), Contact, Social,
  Footer (about text, links), Emergency numbers, Regions, Site notice.
- Links: `safeUrlSchema`; social: `httpsUrlSchema`; the renderer uses
  `isSafeHref` again (defence in depth).
- Removing a region that destinations use: 409 `in_use` naming them.
- Revalidate the whole site layout (`revalidatePath('/', 'layout')`).
- Tests: `javascript:`, `data:` and `//evil.example` refused for footer
  links; e2e: change the phone number, the footer and `/contact` show it;
  a `NEXT_PUBLIC_CONTACT_*` value is no longer read anywhere.

### Task 9: Homepage

**Files:** `src/app/admin/(panel)/homepage/{page,actions}.tsx`, `src/components/admin/homepage/*` (one small form per section type), `src/server/public/home.ts`, public `/` switched from `src/content/home.ts` and `en.ts` `home.*`.

- The fixed set of section types only (not a free-form page builder): edit each section's fields, show or hide it, and Move up or Move down. The order saves with the version.
- Pickers for the destinations, testimonials and FAQs shown; hidden on the
  site if the picked item is not published.
- Popular searches: internal paths only.
- Tests: each section form parses its schema; hiding a section removes it
  from `/`; e2e: change the hero title, `/` shows it; reorder two sections.

### Task 10: Hardcoded content removed, proof table

**Files:** delete `src/content/home.ts` and the old catalog imports outside
booking; move `src/content/photos.ts` credits into the seed;
`docs/architecture/content-proof.md`.

- The proof table has one row per line of `content-audit.md`: where the
  content was, where it comes from now (endpoint), the admin screen that
  edits it, and the test that proves it (file and test name). Booking rows
  say "phase g".
- A test that fails if any file under `src/app/(site)` (except booking)
  imports `@/lib/api`, `@/lib/mock-data` or `@/content/`.
- Full checks, three e2e batches, commit, report, stop.
