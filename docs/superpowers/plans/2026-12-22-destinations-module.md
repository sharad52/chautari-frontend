# Destinations Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner can list, create, edit, preview, publish, unpublish, archive
and (when safe) delete destinations in `/admin`. A published destination
appears on the public site; a draft or archived one does not.

**Architecture:** Admin screens are server components. They call the server
API (`@/server/api`) after `requireSuperadmin()`. One client form posts to
Server Actions, which validate with Zod, call the endpoint from the
screen-to-endpoint table (`docs/architecture/auth-and-admin.md` §9),
revalidate the public pages and return field errors as data. The public
`/destinations` pages move from the old sample catalog (`@/lib/api`) to the
server API, so "publish" really changes what visitors see.

**Tech Stack:** Next.js 16 App Router (Server Actions, Route Handlers,
`revalidatePath`), React 19, Zod 4, Astryx, Vitest, Playwright. No new
dependencies.

**Spec:** the user's phase (e) request (quoted in "Spec" below), plus
`docs/architecture/auth-and-admin.md` (§4 caching and media, §8 data rules,
§9 endpoints, §10 threats) and `docs/api/openapi.yaml`.

## Spec

> Build Destinations end to end as the pattern for every other admin module.
> List: search, filter by region/difficulty/status, sort, pagination, row
> actions. Create/edit in sections: Basics (name, auto slug, region,
> summary), Details (description, difficulty, max altitude, best seasons,
> permits), Media (cover, gallery with reorder, required alt text), SEO,
> Publish. Save draft, publish, unpublish, preview, archive. Prefer archive
> to delete; block deletion when packages or bookings depend on it. Inline
> field errors, including 422 errors mapped from the server. Handle 409 edit
> conflicts without losing the user's input. Rich text: allowlisted
> formatting, sanitised on the server before rendering. Images: JPEG, PNG,
> WebP and AVIF only, size limit, no SVG. Mark real content checking as a
> backend requirement. Each action calls the endpoint in the
> screen-to-endpoint table, checks requireSuperadmin(), validates with Zod,
> and revalidates the affected public pages. Test the full flow: create
> draft, confirm it is not public, publish, confirm it is public, edit,
> archive. Then document the pattern in
> docs/architecture/admin-module-pattern.md and stop for my review.

## Decisions for you to confirm

1. **Rich text editing: a text box with a formatting toolbar and a live
   preview (recommended).** The toolbar has Heading, Bold, Italic, List,
   Numbered list and Link buttons, which insert the allowed formatting
   (`##`, `**bold**`, `- item`, `[text](https://…)`). The preview under the
   box uses the same renderer as the public page, so the owner sees the
   result. It needs no new library, it is small enough for slow phones, and
   the text can only ever contain the allowlisted formatting.
   *Alternative:* a word-processor-style editor (Tiptap or similar). It is
   friendlier, but it adds about 100 KB of script and a second format that
   must be converted and checked. I would add it later only if the owner
   finds the toolbar hard.
2. **Only the destination pages move to the real API now.** `/destinations`,
   `/destinations/[slug]` and their sitemap entries read the server API.
   The home page, packages and guides switch in phase (f) ("replace all
   hardcoded content"). Until then, a newly published destination shows on
   `/destinations` but not in the home page's featured list.
3. **Images: upload inside the image picker.** The picker gets an "Upload
   new image" button next to the library grid. The full Media library
   screen, which shows where each image is used, comes in phase (f).
4. **Deleting** is offered only for a destination that was never published
   and that nothing depends on, and it asks for the password or code again
   (re-auth). Otherwise the screen explains why and offers Archive.
   Bookings do not exist in the admin API until phase (g); the backend
   requirement already says deletion is blocked when bookings depend on an
   item.
5. **Edit conflicts:** if someone else saved first, the form keeps
   everything you typed. A banner says "Someone else changed this
   destination while you were editing", lists the fields that differ, and
   offers **Keep my changes** (saves on top of their version) or **Load
   their version** (asks first, then replaces the form).
6. **The admin forms need JavaScript.** Gallery reordering, the image
   picker and the toolbar need it. The public site still works without it.

## Global Constraints

- `requireSuperadmin()` in every admin page, Server Action and Route Handler.
  Proxy only redirects.
- Zod on the server for every input: form data, search params, route params,
  upload bodies.
- No tokens or personal data in URLs, logs or client props. Server code
  passes DTOs, never whole backend records.
- Colours only from the `@theme` tokens; public text through `src/i18n`; no
  `any`, `@ts-ignore` or eslint-disable comments.
- Every screen has loading, empty, error and success states, keyboard use
  and a 375px layout.
- Uploads: JPEG, PNG, WebP, AVIF; at most 10 MB; no SVG. The frontend checks
  the declared type and the first bytes. Real content checking (magic bytes,
  re-encode, pixel limit, EXIF removal) is a backend requirement.
- Rich text: paragraphs, `##`/`###` headings, bold, italic, bulleted and
  numbered lists, links to `https:`, `mailto:` or an internal path. Rendered
  as React elements, never as raw HTML (`dangerouslySetInnerHTML` is not
  used).

## Review Focus

1. **A 409 conflict** must keep every field the owner typed, including
   gallery order and alt text (tested in Task 6 and in e2e).
2. **Changing the slug of a published destination** breaks old links. The
   form warns about it under the field, and the action revalidates both the
   old and the new address (Task 6 test).
3. **A double click on Save or Publish** must not create two drafts. The
   button is disabled while pending, and create redirects to the edit page
   (Task 6 e2e).
4. **An upload that is too large or not an image** (an SVG renamed `.jpg`,
   a 12 MB file) is refused before it reaches the backend, with a clear
   message (Task 2 tests).
5. **Rich text with HTML or `javascript:` links**, pasted in, shows an inline
   error on save and is never rendered as HTML (Task 1 and Task 6 tests).

---

### Task 1: Rich text renderer and editor

**Files:**
- Create: `src/lib/rich-text.ts` (parse to a small tree),
  `src/components/content/RichText.tsx` (render the tree),
  `src/components/admin/RichTextField.tsx` (toolbar, text box, preview)
- Test: `src/lib/rich-text.test.ts`, `src/components/admin/RichTextField.test.tsx`

**Interfaces:**
- Produces: `parseRichText(text: string): RichBlock[]`, where `RichBlock` is
  `{type:'p'|'h2'|'h3', inline: RichInline[]} | {type:'ul'|'ol', items: RichInline[][]}`
  and `RichInline` is
  `{type:'text', text} | {type:'strong'|'em', children: RichInline[]} | {type:'link', href, children}`.
- `<RichText text={string} className? />`, a server-safe component.
- `<RichTextField name label hint error defaultValue maxLength />`, a client
  component.

- [ ] Tests: `## Title` gives h2; `**a** and *b*` give strong and em; `- x`
  gives ul and `1. x` gives ol; `[a](https://x.test)` gives a link.
  `[a](javascript:alert(1))` is plain text, not a link. `<b>hi</b>` is
  shown as literal text. A blank line starts a new paragraph. An unclosed
  `**` stays as text.
- [ ] Implement the parser with line-based blocks and a small inline
  scanner. Links are checked with `isHttpsUrl`, `isInternalPath` or a
  mailto pattern from `@/lib/schemas/common`.
- [ ] Field tests: Bold wraps the selection in `**`; the preview updates;
  the error is linked by `aria-describedby`.

### Task 2: Media in the server API, and the upload handler

**Files:**
- Modify: `src/server/api/types.ts` (add `AdminMediaApi`),
  `src/server/api/mock/*` (media list, get, upload), `src/server/api/http/index.ts`
- Create: `src/app/admin/media/upload/route.ts` (POST),
  `src/app/mock-media/[id]/route.ts` (mock mode only: serves uploaded
  bytes, 404 otherwise), `src/server/admin/upload.ts` (checks)
- Test: `src/server/admin/upload.test.ts`, mock media tests in `mock.test.ts`

**Interfaces:**
- `admin.media.list(token, {q, page, pageSize}) → Page<Media>`;
  `admin.media.upload(token, {file: Blob, filename, defaultAlt?}) → Media`
  (reuse `mediaSchema` and `mediaPageSchema` from `src/lib/schemas/content.ts`).
- `checkUpload(file: {type: string; size: number; head: Uint8Array}): {ok: true} | {ok: false; code: 'too_large'|'bad_type'}`.
- The route returns `{mediaId, src, alt, width, height}` (the `MediaOption`
  from the image picker), or `{error: code}` with 413 or 422.

- [ ] Tests for `checkUpload`: JPEG, PNG, WebP and AVIF headers pass. SVG
  text, GIF, and a PNG named `image/jpeg` with SVG bytes fail. 10 MB + 1
  byte gives `too_large`.
- [ ] The route: `requireSuperadmin`, same-origin check plus the CSRF token
  (`x-csrf-token`, existing `assertCsrf`), and `Content-Length` refused
  above 10 MB before the body is read. Then `formData()`, the checks, and
  the backend call. A 429 or 413 from the backend is passed on as a plain
  message.
- [ ] Mock: keeps uploaded bytes in memory with a random id. Its own
  magic-byte check stands in for the backend's.
- [ ] ImagePicker: "Upload new image" (file input
  `accept="image/jpeg,image/png,image/webp,image/avif"`). It posts with the
  CSRF token from a server-rendered prop, then selects the new image.

### Task 3: Public destination pages on the server API

**Files:**
- Create: `src/server/public/destinations.ts` (DTO mappers to the card and
  page props), `src/components/destinations/DestinationView.tsx` (the
  detail page body, shared with the preview)
- Modify: `src/app/(site)/destinations/page.tsx`,
  `src/app/(site)/destinations/[slug]/page.tsx`, `src/app/sitemap.ts`, and the
  props of `DestinationCard`, `PackageCard` and `GuideCard` where they read
  old catalog fields
- Test: existing `e2e/destination.spec.ts`, `e2e/destinations.spec.ts`,
  `e2e/no-js.spec.ts` (must still pass); unit tests for the mappers

**Interfaces:**
- `DestinationView({destination: DestinationPageDto, isPreview?: boolean})`;
  `DestinationPageDto` carries only what the page shows. The overview is
  the rich-text `description`, rendered with `<RichText>`. The photo is
  `coverImage` with its credit.
- Filters and sorts keep their current URLs. `minDays`/`maxDays`/`budgetMax`
  map to `PublicDestinationQuery`.
- `generateStaticParams` reads published slugs. Others render on demand.
  `revalidate = 3600` stays.

- [ ] Run the three e2e specs before the change, then switch the pages and
  run them again. They must pass unchanged, except where they asserted
  old-catalog-only text.

### Task 4: The destinations list

**Files:**
- Create: `src/app/admin/(panel)/destinations/page.tsx`,
  `src/app/admin/(panel)/destinations/loading.tsx`,
  `src/server/admin/destinations.ts` (list spec, row DTO)
- Test: `src/server/admin/destinations.test.ts`

**Interfaces:**
- `DESTINATION_LIST: ListSpec` with sorts `-updatedAt` (default), `name`,
  `-popularity`; statuses draft, published, archived; extra filters
  `region` (region id) and `difficulty`. Unknown values fall back to the
  defaults (extends `parseListParams` with `filters`).
- Row DTO: `{id, name, slug, regionName, difficulty, status, updatedAt}`.
- Row actions: **Edit** (primary link), **Preview**, and **View on site**
  (published only, new tab).

- [ ] Tests: invalid `region` and `difficulty` are dropped; the region
  filter goes to the API as `regionId`; a list error shows the error state.
- [ ] Empty state "No destinations yet" with a **New destination** button.
  The search box is hidden when there is nothing to search.

### Task 5: The form

**Files:**
- Create: `src/components/admin/destinations/DestinationForm.tsx` (client),
  `src/components/admin/SlugField.tsx`, `src/components/admin/ListField.tsx`
  (permits), `src/components/admin/GalleryField.tsx`,
  `src/app/admin/(panel)/destinations/new/page.tsx`,
  `src/app/admin/(panel)/destinations/[id]/page.tsx`
- Test: `DestinationForm.test.tsx`, `SlugField.test.tsx`, `GalleryField.test.tsx`

**Interfaces:**
- `DestinationForm({mode: 'create'|'edit', initial: DestinationFormValues, regions, media, csrfToken, status, version, id?})`.
- `DestinationFormValues` uses form-friendly strings and arrays. It lives in
  `src/server/admin/destinations.ts` with `toFormValues(admin)` and
  `fromFormData(fd)`.
- Sections in order: **Basics** (name, slug, region, summary), **Details**
  (description as rich text, difficulty, typical days min–max, max
  altitude, best seasons as checkboxes, permits, start and end point),
  **Media** (cover, gallery), **SEO** (title ≤ 60 and description ≤ 160,
  each with a counter), **Publish** (status badge, buttons; a side card
  from `lg` up).

- [ ] SlugField: follows the name (lowercase, `-`, Nepali and accented
  letters dropped) until the owner edits it. "Reset from name" brings that
  back. When the item is published it warns that "Changing the address
  breaks links people saved."
- [ ] GalleryField: up to 20 images, each with a required alt text and
  Move up, Move down and Remove buttons. The order shows as "Photo 2 of 5".
  Moving keeps the focus on the moved item.
- [ ] Error summary at the top: a list of links to the fields. It gets the
  focus after a failed save. Each field shows its own message.
- [ ] Save bar and unsaved-changes warning from phase (d).

### Task 6: Server Actions

**Files:**
- Create: `src/app/admin/(panel)/destinations/actions.ts`
- Test: `src/app/admin/(panel)/destinations/actions.test.ts` (API mocked)

**Interfaces:**
- `saveDestination(prev: FormResult, fd: FormData): Promise<FormResult>`
  creates or updates, depending on whether `id` is present.
- `changeDestinationStatus(fd)` publishes, unpublishes or archives, with
  `version`. `deleteDestination(fd)` uses re-auth.
- `FormResult = {status:'idle'} | {status:'invalid', fieldErrors: Record<string,string>, values} | {status:'conflict', values, theirs: DestinationFormValues, changed: string[]} | {status:'error', message}`.
  Success redirects (create to `/admin/destinations/{id}`) with a flash code.

- [ ] Tests:
  - No session or a visitor session gives no API call, and the guard
    redirects.
  - Bad form data gives `invalid` with field names matching the form
    (`gallery.2.alt`, `typicalDays.max`).
  - A backend 422 `fields[].path` is mapped to the same names.
  - `slug_taken` gives an inline error on the slug.
  - A 409 `version_conflict` gives `conflict` with the user's values
    unchanged, plus the changed field list.
  - A 422 `unpublished_dependency` on publish names the dependency.
  - A 409 `in_use` on delete says "Packages use this destination. Archive
    it instead."
  - Each success calls `revalidatePath` for `/destinations`,
    `/destinations/{slug}` (and the old slug if it changed), `/` and
    `/sitemap.xml`.
- [ ] Origin check (`assertSameOrigin`) first in each action.

### Task 7: Preview

**Files:**
- Create: `src/app/admin/(panel)/preview/destination/[id]/page.tsx`

- [ ] `requireSuperadmin`, `GET /admin/destinations/{id}`, then
  `DestinationView` with `isPreview`. A fixed banner says "Preview: visitors
  can't see this until it is published", with a back link. `noindex` (the
  admin area already sends it). It works for drafts and archived items.

### Task 8: End-to-end test, docs, checks

**Files:**
- Create: `e2e/admin-destinations.spec.ts`,
  `docs/architecture/admin-module-pattern.md`
- Modify: `docs/api/backend-security-requirements.md` (uploads, rich text,
  slug and dependency checks), `docs/architecture/auth-and-admin.md` (§9:
  the upload route path and the mock media route), `README.md` env table if
  it changes

- [ ] e2e full flow (desktop and mobile):
  1. Create a draft.
  2. `/destinations/<slug>` gives 404, and the slug is not in the
     `/destinations` list.
  3. Preview shows it.
  4. Publish; the page is public and listed.
  5. Edit the summary; the public page shows the new text.
  6. Archive; the page gives 404 again.
- [ ] e2e: a 409 conflict in two tabs keeps the typed text. Delete is
  refused for a seeded destination that has packages. Upload refuses an SVG.
- [ ] Pattern doc: the files per module, the list spec, the form values and
  mappers, the action result type, the error mapping table (422, 409
  version, 409 slug, 409 in_use, 422 dependency), revalidation, preview,
  tests to copy, and a checklist for the next module.
- [ ] Screenshots at 375 and 1280 of the list, the form (with errors) and
  the preview; critique them and fix what they show.
- [ ] Lint, typecheck, test, build, contrast if colours change, e2e in
  three batches. Commit, then stop for review.
