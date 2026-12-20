# UI review: himalayanstoriestrek

Reviewed 2026-12-20 on branch `ui-redesign`, including uncommitted changes. No app code was changed.

**Scope.** Every route in `src/app`, every shared component in `src/components`, the Tailwind v4
`@theme` block and global styles (`src/app/globals.css`; there is no separate Tailwind config file),
and the Astryx theme source.

**Method.** Code reading against the ui-ux-pro-max rules and this repo's `frontend-design` and
`a11y-review` skills, then headless Chromium against a production build in mock mode at 320, 360 and
1280px wide. Findings marked **[measured]** were reproduced in the browser. **[code]** means read
from source only.

**Not covered.** Real screen readers, real phones, Safari and Firefox, HTTP API mode, and an axe or
Lighthouse scan.

## Summary

| Severity | Count | Meaning                                                    |
| -------- | ----- | ---------------------------------------------------------- |
| Critical | 2     | Loses the visitor's work or the whole page                 |
| High     | 11    | Blocks or misleads some visitors, or clearly fails WCAG AA |
| Medium   | 12    | Slows people down or weakens trust                         |
| Low      | 8     | Polish                                                     |

Fix first: C1, C2, H1, H2, H4 and H6. H1, H2 and H6 are only a few lines each.

---

## Critical

### C1. Refresh or browser Back loses the booking, and the booking number [measured]

- **Where:** `src/components/booking/BookingFlow.tsx:41-61`
- **Problem:** The step, date, people, contact details and finished booking live only in `useState`.
  From step 2, browser Back leaves the flow for the package page. Reloading the confirmation returns
  to "Choose a date" and the booking number is gone. The page tells people to keep that number, and
  lookup needs it.
- **Fix:** Push each step to the URL (`?step=people`) so Back moves one step. Keep the draft in
  `sessionStorage` and clear it when the booking succeeds. Restore the finished booking after a
  reload. Never put the email or other contact details in the URL. Add a "Copy number" button.

### C2. If the map script fails to load, the whole destination page disappears [measured]

- **Where:** `src/components/map/RouteMapLazy.tsx:8-11`, `:59-63`
- **Problem:** With only the map's chunk blocked, scrolling to Route replaced the whole page with
  "Something went wrong": route, packages and prices included. "Try again" did not recover, even with
  the chunk unblocked. The map is described as "an extra", but one dropped request on a weak
  connection ends the visit.
- **Fix:** Put an error boundary around the map only (Next's `catchError`, or a small class
  component). Its fallback keeps the box and says "The map could not load. The full route is listed
  below." Offer a retry that starts a fresh import, and test it. Use `loading: () => <p>…</p>` too:
  `loading: () => null` leaves an empty box while the chunk downloads.

---

## High

### H1. The skip link is hidden behind the header [measured]

- **Where:** `src/components/layout/SkipLink.tsx:11`, `src/components/layout/Header.tsx:20`
- **Problem:** Both use `z-50` and the header comes later, so it paints over the focused link.
  Keyboard users' first Tab shows nothing. `focus:not-sr-only` also resets the padding, so the link
  is only 24px tall. The e2e test checks focus, not visibility, so it passes.
- **Fix:** Use `focus:z-60 focus:px-4 focus:py-3`. Extend the test with an `elementFromPoint` check.

### H2. The home search box has no visible focus [measured]

- **Where:** `src/components/home/Hero.tsx:68`, `:77`
- **Problem:** The input has `focus-visible:outline-none` and nothing replaces it on the input or
  either wrapper. Only the caret shows. This is the main control on the home page.
- **Fix:** On the pill at line 68 add `has-[input:focus-visible]:outline-2
has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-marigold-400`.

### H3. Text over photos fails contrast, worst on the mobile home page [measured]

- **Where:** `src/components/home/Hero.tsx:41-48`, `:52`, `:62`;
  `src/app/destinations/[slug]/page.tsx:147-150`; `src/app/packages/[slug]/page.tsx:133-136`
- **Problem:** Needed: 4.5:1, or 3:1 for large text. Measured on the loaded photos:

  | Page and width          | Text                      | Typical contrast |
  | ----------------------- | ------------------------- | ---------------- |
  | Home, 360               | h1 (48px)                 | 2.3 to 2.7       |
  | Home, 360               | Lead (18px)               | 3.2 to 3.5       |
  | Home, 360               | "Trekking in Nepal" label | 2.7              |
  | Everest Base Camp, 1280 | "Home" breadcrumb         | 2.5              |
  | Gokyo Lakes, 360        | Current breadcrumb        | 4.0              |
  | Upper Mustang, 1280     | Breadcrumbs               | 3.9 to 4.3       |

  `npm run contrast` passes because it checks token pairs, not text on photos.

- **Fix:** On mobile, darken the home wash behind the text (about `via-stone-900/75 to-stone-900/60`).
  Add a top gradient behind breadcrumbs (`from-stone-900/75 to-transparent`, about 8rem tall), or
  place them on a solid bar. Re-measure after changing: these photos will be replaced, so design for
  a bright sky.

### H4. When a date sells out, the visitor is left at a dead end [measured]

- **Where:** `src/components/booking/BookingFlow.tsx:159-168`, `:209-216`
- **Problem:** At Confirm, the message says "Please choose another date", but the flow stays on
  "Check and confirm" with the sold-out date and an active Confirm button. The message is at the top
  of the form and was off-screen at 1280x900, so the click appears to do nothing.
- **Fix:** For `sold_out` and `past_departure`, clear the date and go to the date step. For
  `not_enough_seats`, go to the people step with the new limit. Keep the contact details, and move
  focus to the message. `go()` clears `errors.api` (line 98), so set the error after the step change.

### H5. Date and people errors are not announced [measured]

- **Where:** `src/components/booking/DepartureStep.tsx:30-34`,
  `src/components/booking/PeopleStep.tsx:77-81`, `src/components/booking/BookingFlow.tsx:102-121`
- **Problem:** Focus stays on Continue and the error is not in a live region, so a screen reader user
  hears nothing. On the date step the error is above six date cards and can be off-screen on a phone.
- **Fix:** On failure, focus the first open radio or the people input (both already reference the
  error through `aria-describedby`), and add `role="alert"` to the message.

### H6. "Clear all filters" clears the results but not the controls [measured]

- **Where:** `src/components/destinations/DestinationFilters.tsx:26`, `:45`, `:66`;
  `src/components/guides/GuideFilters.tsx:31` (same pattern, [code])
- **Problem:** After clearing, the page lists all 6 destinations while the form still shows
  "Mustang" and the old search text. The next change submits those old values again. The inputs are
  uncontrolled (`defaultValue`) and survive client navigation.
- **Fix:** Wrap the fields in a fragment or element keyed by the filters, for example
  `<div key={JSON.stringify(filters)}>`, so they remount. Do not put `key` on `next/form` itself: its
  docs say that is unsupported. Check that keyboard focus survives an automatic submit.

### H7. The route map traps scrolling on phones [measured]

- **Where:** `src/components/map/RouteMap.tsx:33-39`
- **Problem:** A swipe starting on the map moved the page 0px and panned the map. The same swipe
  elsewhere moved the page 165px. At 360px the map is 324px wide, so most thumbs land on it. The
  comment says the map never traps page scroll.
- **Fix:** Turn off one-finger dragging on touch screens
  (`dragging={!window.matchMedia('(pointer: coarse)').matches}`) and keep pinch and zoom buttons, or
  require a "Use map" tap first.

### H8. On phones, filters push every result off the first screen [measured]

- **Where:** `src/app/destinations/page.tsx:47-56`,
  `src/components/destinations/DestinationFilters.tsx:26`; `src/app/guides/page.tsx:48`
- **Problem:** At 360x740 the filter form is 798px tall and the first trek starts at 1,341px, nearly
  two screens down. On guides it starts at 843px. Each automatic submit also scrolls to the top, so
  the results stay out of sight and the change looks like it did nothing.
- **Fix:** Below `lg`, fold the filters into a `<details>` labelled "Filters (2)", with search and
  sort left visible. It works without JavaScript. Set `scroll={false}` on the form so the visitor
  keeps their place.

### H9. The headline "From" price can be one most visitors cannot use [measured]

- **Where:** `src/lib/money.ts` (`pickFromPrice`), `src/lib/mock-data/packages.ts` (Manaslu),
  `src/i18n/en.ts:117`
- **Problem:** Manaslu Circuit shows "From NPR 135,000", which is the "Nepali resident rate"
  package. The package open to everyone is USD 1,690. Also, with mixed currencies the function picks
  one currency (NPR on a tie), yet the card says "The cheapest package", which is not known. This
  undercuts the site's main promise of clear prices.
- **Fix:** Add an eligibility field to packages, leave restricted rates out of "From", and badge them
  "Nepali residents only" on cards, package pages and in booking. When a destination has both
  currencies, show both: "From NPR 85,000 or USD 820".

### H10. Trip length and day-by-day plan disagree on 10 of 12 packages [measured]

- **Where:** `src/lib/mock-data/packages.ts` (`itinerary: route(...)`),
  `src/app/packages/[slug]/page.tsx:254-255`, text at `src/i18n/en.ts:290`
- **Problem:** Packages reuse the destination's reference route but call it "The plan for this
  package". Examples: "Everest Base Camp with porter and extra rest day" says 14 days and lists 11;
  Manaslu Circuit says 14 and lists 11; Langtang says 7 and lists 6.
- **Fix:** Give each package its own itinerary, with arrival and rest days. Add a unit test that the
  last itinerary day equals `durationDays`. Until then, label the section "Reference route".

### H11. Booking details are cut off at 320px [measured]

- **Where:** `src/components/booking/ReviewStep.tsx:68-70`,
  `src/components/booking/BookingSummary.tsx:36-44`,
  `src/components/booking/BookingConfirmation.tsx:32-37`
- **Problem:** A long email is clipped at the card edge on the review step, where people check it.
  On the confirmation even "Waiting for the agency to confirm" is clipped, and the booking number
  splits into "CH-" and "KE38PS". The e2e overflow test misses this because the card hides it. 320px
  is also what a 1280px screen shows at 400% zoom.
- **Fix:** Add `min-w-0 wrap-anywhere` to the `dd` elements and use `grid-cols-1` (which is
  `minmax(0,1fr)`) as the summary's base. For the number use `whitespace-nowrap text-3xl sm:text-4xl`.
  Use `padding={4}` on the confirmation card on small screens.

---

## Medium

### M1. Choosing "Book this date" still asks for the date [measured]

- **Where:** `src/components/booking/BookingFlow.tsx:41-45`
- **Problem:** The date is preselected, but the flow opens on "Step 1 of 4: Choose a date", and at
  360px the form starts 580px down. If the linked date is no longer open, it is dropped silently.
- **Fix:** With a valid date, start on the people step; the date can still be changed. With a blocked
  one, stay on step 1 and say "That date is no longer open."

### M2. The group minimum is used as the party size [measured]

- **Where:** `src/components/booking/BookingFlow.tsx:46`, `:108`
- **Problem:** The Langtang budget package opens with 3 people and a total of NPR 144,000 before the
  visitor has answered. Switching to a date with fewer seats also lowers the count without saying so.
- **Fix:** Start at 1, show no total until the people step, and explain any reduction.

### M3. The minimum-group rule appears only after it fails [measured]

- **Where:** `src/components/booking/DepartureStep.tsx:67-71`, `src/i18n/en.ts:344`
- **Problem:** A solo traveller picks an empty date, continues, and is told to "choose a date that
  others have already booked". Nothing on the date cards shows which dates those are.
- **Fix:** Show it per date: "Runs already confirmed" or "Needs 3 people to run". Put the number
  needed in the error.

### M4. Contact errors stay after the field is fixed [measured]

- **Where:** `src/components/booking/BookingFlow.tsx:249`,
  `src/components/booking/BookingLookup.tsx:79`
- **Problem:** A valid name still shows red, with `aria-invalid="true"`, until Continue is pressed.
- **Fix:** Once a field has an error, recheck it on change and clear it when valid.

### M5. "Change" sends people back through every step [measured]

- **Where:** `src/components/booking/BookingFlow.tsx:99-121`
- **Problem:** Changing people from the review step leads to "Your details" again, not the review.
- **Fix:** Remember that the visitor came from review, label the button "Save and return to review",
  and go straight back if the choice is still valid.

### M6. Packages cannot really be compared [code]

- **Where:** `src/components/packages/PackageCard.tsx:20-36`, `src/app/packages/page.tsx:45`,
  `src/i18n/en.ts:118`, `:154`, `:472`
- **Problem:** The site promises "Compare 2 packages" and "Price, inclusions, guide and itinerary
  side by side", but cards do not show what is included. `/packages` has 12 cards over 6,628px on a
  phone with no filter or sort.
- **Fix:** Show two or three differences on each card ("Flights included", "Meals not included"). On
  destination pages add a small comparison table. Add destination, currency and length filters to
  `/packages`.

### M7. The package page opens with the agency, not the trip [measured]

- **Where:** `src/app/packages/[slug]/page.tsx:185-191`, `:211`, `:259-261`
- **Problem:** The first text under the photo is an unlabelled line about the agency. At 360px, what
  is included starts at 2,246px, and the only "Book a departure" button is at 970px on a 5,009px
  page. Destination pages have section links; package pages do not.
- **Fix:** Order it: trip summary, included, dates, itinerary, then a headed "About the agency". Reuse
  the section nav. On phones add a slim sticky bar with price and "Choose a date", and leave room for
  it at the page bottom.

### M8. No feedback while filters or the booking page load [code]

- **Where:** `src/components/destinations/DestinationFilters.tsx:157`,
  `src/components/guides/GuideFilters.tsx:75`, `src/app/packages/[slug]/book/`
- **Problem:** These routes render on request and have no loading state, so on a slow connection a
  tap seems ignored. The list pages skip `loading.tsx` on purpose, to keep filters working without
  JavaScript.
- **Fix:** Keep that choice. Use `useFormStatus` in the submit button and dim the old results. The
  booking page needs JavaScript anyway, so give it a `loading.tsx`.

### M9. Loading skeletons show the old layout [code]

- **Where:** `src/app/destinations/[slug]/loading.tsx:14-23`, `src/app/guides/[slug]/loading.tsx:13-21`
- **Problem:** They draw a padded two-column header, but the pages now open with a full-width band and
  an overlapping facts panel, so the page jumps. `packages/[slug]` has no skeleton.
- **Fix:** Match the current header heights and facts panel, and add one for packages.

### M10. The season table hides three of four seasons on a phone [measured]

- **Where:** `src/components/destinations/SeasonTable.tsx:14-20`
- **Problem:** At 360px, 326px of a 576px table shows: the trek name and Spring. The trek column
  scrolls away, and little suggests there is more. Autumn, described as the busiest season, is out
  of view.
- **Fix:** Make the first column `sticky left-0 bg-stone-25`, use short headings ("Summer") and
  tighter cells. Below `sm`, a list of season chips per trek would fit without scrolling.

### M11. Price sort is misleading with two currencies [code]

- **Where:** `src/lib/api/mock/catalog.ts:123-142`, `src/i18n/en.ts:106-107`
- **Problem:** "Price, high to low" lists all NPR prices before any USD price, with no explanation.
- **Fix:** Add group headings ("Priced in NPR", "Priced in USD") or a note beside the sort.

### M12. The mobile menu stays open when focus leaves it [measured]

- **Where:** `src/components/layout/MobileNav.tsx:54-106`
- **Problem:** Tabbing past the last item moves focus into the page while the menu still covers the
  top of it. Tapping outside does not close it either ([code]).
- **Fix:** Close it when focus moves outside (`onBlur` with `relatedTarget`) and on an outside tap.

---

## Low

### L1. "Find my booking" is the strongest button on every page [measured]

- **Where:** `src/components/layout/Header.tsx:42-48`
- **Problem:** The only filled button in the header serves people who have already booked, and it
  competes with "Search treks" and "Book a departure".
- **Fix:** Make it an outlined or plain link.

### L2. Repeated filled buttons in package lists [measured]

- **Where:** `src/components/packages/PackageCard.tsx:83-89`
- **Problem:** 12 identical green pills break the project's "one primary action per view" rule.
- **Fix:** Use the secondary style, or the arrow circle from `DestinationCard`.

### L3. Dates that cannot be booked take the top spot [measured]

- **Where:** `src/components/booking/DepartureStep.tsx:36`,
  `src/components/packages/DepartureList.tsx:44`
- **Problem:** The first card is "Departed", and half of the six cards cannot be chosen.
- **Fix:** In booking, leave out past dates. On the package page, move them to the end or fold them.

### L4. Section links can cover a focused link [measured]

- **Where:** `src/app/globals.css:66`, `src/app/destinations/[slug]/page.tsx:202`
- **Problem:** Scroll padding is 5rem, but the header and section nav together are about 125px. When
  tabbing backwards at 1280px, a package title landed entirely under the nav. The card outline was
  still partly visible.
- **Fix:** Raise the scroll padding to 9rem on pages with the section nav.

### L5. Small tap targets [measured]

- **Where:** `src/components/ui/PhotoCredit.tsx:24-27`, `src/app/packages/[slug]/page.tsx:45-46`,
  `src/components/map/RouteMap.tsx:33`
- **Problem:** Photo credit links are 17px tall, the guide and destination links in package facts are
  22px, and map zoom buttons are 30px. WCAG asks for 24px, with exceptions; this project asks for 44px.
- **Fix:** Add `inline-flex min-h-11 items-center` where there is room, and enlarge the zoom buttons
  in `globals.css`.

### L6. Full-page error fallback is probably unstyled [code]

- **Where:** `src/app/global-error.tsx:12-25`
- **Problem:** It replaces the layout, so the Astryx `Theme` wrapper and the fonts are missing, and
  the theme CSS only applies inside that wrapper.
- **Fix:** Wrap it in `Providers`, or use a plain button with Tailwind token classes.

### L7. Nationality asks the browser for a country name [code]

- **Where:** `src/components/booking/ContactStep.tsx:21`
- **Problem:** `autoComplete="country-name"` fills "United Kingdom" where "British" is expected.
- **Fix:** Label the field "Country of citizenship", or turn autofill off for it.

### L8. Breadcrumbs take three lines on phones [measured]

- **Where:** `src/components/layout/Breadcrumbs.tsx:23-28`, `src/app/packages/[slug]/book/page.tsx:34-46`
- **Problem:** The booking page's trail wraps to three rows, and the package name then appears again
  directly below it.
- **Fix:** Below `sm`, show only the parent as a back link ("‹ Langtang Valley and Kyanjin Ri").

---

## Path from destination to booking

| Step               | What works                                     | What gets in the way |
| ------------------ | ---------------------------------------------- | -------------------- |
| Find a destination | Shareable filters that work without JavaScript | H6, H8, M11          |
| Destination page   | Clear facts, sticky section links, price card  | C2, H7, H9           |
| Choose a package   | Same facts on each card                        | H10, M6, M7          |
| Pick a date        | Blocked dates explain why                      | M1, M3, L3           |
| People and details | Running total, focus moves to each step        | H5, M2, M4           |
| Confirm            | Full review before sending                     | H4, H11, M5          |
| Confirmation       | Clear number, link to lookup                   | C1, H11              |

## Keep as it is

- One set of color tokens; every pair in `npm run contrast` passes.
- One `h1` and no skipped heading levels on the eight pages checked.
- No page-level sideways scroll on the booking screens checked at 320px.
- Contact errors with a focused, linked summary and messages beside each field.
- The route as text beside the map, and honest "Sample data" and "Demo" labels.

## Suggested order

1. **Small fixes:** H1, H2, H5, H6, H7, H11, M4.
2. **Booking flow, together:** C1, H4, M1, M2, M3, M5.
3. **Resilience and mobile:** C2, H3, H8, M8, M9, M10.
4. **Price and content trust (needs your decisions on data):** H9, H10, M6, M7, M11.
5. **The rest:** M12 and all Low items.
