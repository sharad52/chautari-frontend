# Admin shell: design and implementation plan

Status: **waiting for review.** No code is written until this plan is approved.

**Goal:** the frame every admin screen lives in (sidebar, top bar, dashboard)
and the reusable parts the content modules will be built from. It is for a
non-technical site owner: calm, clear, fast and in the site's own look.

**Builds on:** the superadmin login (commit `1fed558`): `requireSuperadmin`,
`AdminTopBar`, `SessionTimer`, `ReauthDialog`, `src/app/admin/(panel)/layout.tsx`.

## 1. What the owner sees

### Desktop (1280px)

```
┌───────────────────┬──────────────────────────────────────────────────┐
│ ⛰ himalayanstories│ Dashboard › …                View site ↗   (SO) ▾ │
│   trek · Admin    ├──────────────────────────────────────────────────┤
│                   │ Good morning, Site owner                         │
│ ◫ Dashboard       │ [+ Destination] [+ Package] [+ Guide] [+ Page]   │
│                   │                                                  │
│ TREKKING          │ ┌ Needs your attention ─┐ ┌ Recent bookings ───┐ │
│ ◎ Destinations    │ │ bookings waiting      │ │ last 5             │ │
│ ↝ Routes          │ └───────────────────────┘ └────────────────────┘ │
│ ☺ Guides          │                                                  │
│ ▤ Packages        │ Drafts not yet published                         │
│                   │  Name            Type         Last edited  Edit  │
│ SALES             │  Gokyo Lakes     Destination  2 days ago   [→]   │
│ ▣ Bookings        │  Spring FAQ      FAQ          5 days ago   [→]   │
│ ¤ Payments        │                                                  │
│ ☻ Visitors        │                                                  │
│                   │                                                  │
│ WEBSITE           │                                                  │
│ ⌂ Homepage        │                                                  │
│ ▢ Pages           │                                                  │
│ ? FAQs            │                                                  │
│ ❝ Testimonials    │                                                  │
│ ▦ Media library   │                                                  │
│                   │                                                  │
│ SYSTEM            │                                                  │
│ ⚙ Site settings   │                                                  │
│ ☰ Audit log       │                                                  │
│ ⛨ My security     │                                                  │
│                   │                                                  │
│ « Collapse        │                                                  │
└───────────────────┴──────────────────────────────────────────────────┘
```

Collapsed, the sidebar shows icons only, each with its label as a tooltip and
as its accessible name.

### Phone (375px)

```
┌─────────────────────────────────┐
│ ☰  Dashboard          (SO) ▾    │   ☰ opens the sidebar as a drawer
├─────────────────────────────────┤
│ Good morning, Site owner        │
│ [+ Destination] [+ Package]     │   quick-add buttons wrap
│ [+ Guide]       [+ Page]        │
│                                 │
│ Needs your attention            │   panels stack
│ Recent bookings                 │
│ Drafts (rows become cards)      │
└─────────────────────────────────┘
```

On the phone, breadcrumbs shrink to the current page title. "View site" moves
into the account menu.

## 2. Sidebar

- Groups, exactly as specified:
  - **Dashboard**
  - **Trekking:** Destinations, Routes, Guides, Packages
  - **Sales:** Bookings, Payments, Visitors
  - **Website:** Homepage, Pages, FAQs, Testimonials, Media library
  - **System:** Site settings, Audit log, My security
- Built on Astryx `AppShell` and `SideNav` (`SideNavSection`, `SideNavItem`),
  themed with our tokens. They provide collapsing, the mobile drawer and
  keyboard use, so we do not hand-build them.
- Every item has an icon (added to `src/components/ui/Icon.tsx`), a label and
  an active state: a marigold bar plus bold text, and `aria-current="page"`.
  The item stays active on sub-pages too (for example `/admin/destinations/12`).
- Collapsed or open is remembered in a cookie (`hst_admin_nav`), so the
  server renders it correctly with no jump on load. It is only a display
  preference, never used for security.
- Keyboard: Tab reaches every item; the collapse button has a label and
  `aria-expanded`. In the drawer, Escape closes it and focus returns to ☰.
- Exactly one skip link and one main area. `AppShell` adds its own
  skip-to-content and uses `role="main"`; it must not duplicate ours. This is
  checked in the e2e test.
- The nav list lives in one file (`src/components/admin/adminNav.ts`) with
  labels from `src/i18n`, so the sidebar, breadcrumbs and placeholders stay
  in step.

## 3. Top bar

- **Breadcrumbs:** built from the path and the nav list, reusing
  `src/components/layout/Breadcrumbs.tsx` (`nav aria-label="Breadcrumb"`,
  `aria-current` on the last item). Pages can pass a final crumb such as a
  destination's name.
- **View site:** opens the public homepage in a new tab, and says so to screen
  readers.
- **Account menu:** initials button, showing the name, "My security" and
  **Log out** (a POST form, as now). It replaces the current `AdminTopBar`.
- `SessionTimer` (idle warning) and the `ReauthDialog` stay as they are.

## 4. Dashboard

No decorative charts. Four parts:

1. **Greeting and quick-add buttons:** New destination, New package, New
   guide, New page. Each links to that module's create page.
2. **Needs your attention:** bookings waiting for a decision.
3. **Recent bookings:** the last five.
4. **Drafts not yet published:** real data. The newest eight drafts across
   destinations, routes, guides, packages, pages, FAQs and testimonials, read
   from the admin API (`status=draft`). Shows name, type, last edited and an
   Edit link.

**Honest gap:** the admin API has no bookings yet; they arrive in phase (g).
Until then, panels 2 and 3 show a plain empty state: "Bookings will appear
here once online booking is switched on." No fake numbers.

Every panel has its own loading skeleton, empty state and error state. One
failing panel does not break the others: each one is a separate server
component inside its own Suspense and error boundary.

## 5. Screens that come later

Every sidebar link opens a real, guarded page now. For modules not built yet,
the page shows its title (PageHeader) and an EmptyState: "This screen arrives
in a later step." It is never a 404. Each module replaces its placeholder when
it is built (Destinations in phase e, the rest in phase f, sales in phase g).

## 6. Reusable parts (`src/components/admin/`)

| Part                        | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **DataTable**               | Server-side search, filter, sort and pagination, all kept in the URL (`?q=&status=&sort=&page=&pageSize=`). The server reads them with a Zod schema (invalid values are ignored) and makes one API call. Search and filters are a plain GET form, so they work without JavaScript; a small client part only submits on change. Sort headers are links with `aria-sort`. Pagination says "Showing 21–40 of 63". On a phone, rows become stacked cards. Has loading, empty ("No destinations yet" with a create button), no-results ("Nothing matches 'xyz'" with a clear button) and error states. |
| **PageHeader**              | Title, a one-line explanation, and at most one main action (plus optional secondary ones).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **FormSection**             | A titled group of fields with a short explanation: explanation on the left and fields on the right at desktop size, stacked on a phone. Uses `fieldset` and `legend`.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **StatusBadge**             | Draft, Published, Archived (and later booking and payment states). Always text plus colour, never colour alone.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **ConfirmDialog**           | Astryx Dialog for actions that need a yes. Destructive ones use brick, name exactly what will happen ("Delete the destination Gokyo Lakes? This cannot be undone."), and put focus on Cancel. It can require re-auth first (uses `ReauthDialog`).                                                                                                                                                                                                                                                                                                                                                 |
| **ImagePicker**             | Choose an image from the media library in a dialog with search, show a preview, and require alt text. Uploading new images comes with the Media module (phase f).                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **EmptyState**              | Reuses `src/components/ui/EmptyState.tsx`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Toast**                   | Astryx `useToast`. A result that has to survive a redirect ("Destination saved") is passed once through a short-lived, httpOnly flash cookie, read and cleared on the server, then shown as a toast. Errors that need action stay on the page, not in a toast.                                                                                                                                                                                                                                                                                                                                    |
| **Unsaved-changes warning** | When a form has changes: the browser's own leave-page warning, plus a confirm when clicking a sidebar link, breadcrumb or "View site".                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Sticky save bar**         | Appears at the bottom when a form has changes: "You have unsaved changes", Discard and Save. Shows "Saving…", then "Saved", or the error. Stays above the phone's bottom edge and does not cover the last field.                                                                                                                                                                                                                                                                                                                                                                                  |

None of these components call the backend themselves. Pages and Server
Actions do that through the DAL, and every action still calls
`requireSuperadmin` (and the re-auth check where needed).

## 7. Tasks

Each task is test-first where there is behaviour to test.

1. **Nav model and icons:** `adminNav.ts`, the new icons, and i18n labels.
   Tests: every group and item is present and in order; active-item
   matching for sub-paths.
2. **Shell:** `AppShell` + `SideNav` + top bar (breadcrumbs, View site,
   account menu) in `src/app/admin/(panel)/layout.tsx`; the collapse cookie;
   theming in `src/themes/source/chautari.ts`.
3. **Placeholders** for every module not built yet.
4. **Reusable parts:** URL-state helpers (`parseListParams`,
   `listHref`) with unit tests first, then DataTable, PageHeader, FormSection,
   StatusBadge, ConfirmDialog, ImagePicker, Toast with the flash cookie,
   unsaved-changes guard and save bar, with component tests.
5. **Dashboard:** drafts panel from the API, the two honest booking panels,
   quick-add buttons, each panel with its loading, empty and error states.
6. **e2e at 375px and 1280px:**
   - sidebar by keyboard, the active item, the drawer on a phone, the
     collapse setting surviving a reload
   - breadcrumbs, View site, log-out from the account menu
   - every sidebar link opens a page (no 404)
   - one skip link and one main area
   - a visitor or no session still gets nothing; no admin HTML leaks
7. **Look and fix:** screenshots of the dashboard, a placeholder, the open
   drawer and the collapsed sidebar at 375px and 1280px. Write down what is
   wrong, fix it, and take them again.
8. **Phase check:** lint, typecheck, unit tests, build, e2e (in batches),
   contrast check if a colour changed. Commit, report, and stop for review.

## 8. Decisions for you to confirm

- **Booking panels show an honest empty state** until phase (g), rather than
  sample numbers.
- **Unbuilt modules get placeholder pages** rather than being hidden from
  the sidebar, so you can review the whole navigation now.
- **The first real use** of DataTable, FormSection, ImagePicker and the save
  bar is the Destinations module (phase e). In this phase they are proven by
  their tests.
- **"View site"** opens in a new tab.

## 9. Not in this phase

- No content editing screens (phase e onward).
- No bookings, payments or visitors data (phase g).
- No uploads (Media, phase f).

## Findings during the build

- **Flash messages:** the plan said an httpOnly cookie read on the server. A
  shared layout does not render again on every navigation, so the server
  cannot reliably show and clear it. The cookie now holds only a fixed code
  (`saved`, `created`, …, checked against a list), never data. The page
  script shows the toast and deletes it.
- **Skip link:** Astryx `AppShell` brings its own skip link and main area.
  The root layout's skip link moved into `SiteFrame` and `AdminAuthFrame`, so
  every page has exactly one of each (checked in e2e).
- **The sidebar cookie name** lives in `adminNav.ts`. Exported from the
  `'use client'` shell, the server got a client reference instead of the
  string, and the collapsed sidebar opened again on reload.
- **The brand moved from the sidebar to the top bar.** The first screenshots
  had breadcrumbs above the sidebar and no lines between the areas. On phones
  the top bar shows the logo and the page's name.
- **Astryx names the collapse and drawer buttons itself** ("Collapse
  sidebar", "Open navigation").
- **The dashboard greets with "Namaste"**, so the server's time zone
  doesn't matter.
