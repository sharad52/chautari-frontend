---
name: a11y-review
description: "Accessibility and performance review checklist for Chautari pages and components (WCAG 2.2 AA): keyboard use, focus, labels, headings, landmarks, contrast, motion, forms and errors, the Leaflet map, and slow-network behaviour. Use before finishing any UI change, when reviewing a page, or in phase 6's accessibility and speed check."
---

# Accessibility and speed review

Go through every item for the page or component you changed. Fix what fails
before calling the work done. Report anything you could not check.

## Structure

- [ ] One `h1`; headings go in order with no skipped levels
- [ ] Landmarks: `header`, `nav` (with `aria-label` if more than one),
      `main id="main"`, `footer`
- [ ] The skip link is the first focusable element and jumps to `#main`
- [ ] Lists of cards are `<ul>`/`<li>`; each card has a single link (the title)
      with the rest of the card clickable through CSS, not nested links
- [ ] Breadcrumbs are a `nav aria-label="Breadcrumb"` with
      `aria-current="page"` on the last item
- [ ] `<html lang="en">`; each page has a unique `<title>`

## Keyboard and focus

- [ ] Everything works with Tab, Shift+Tab, Enter, Space and arrow keys
      (radio cards)
- [ ] Focus is always visible (marigold outline) and never trapped, except
      inside an open dialog
- [ ] The mobile nav toggle has `aria-expanded` and `aria-controls`; Escape
      closes it and focus returns to the toggle
- [ ] When a booking step changes, focus moves to the new step's heading

## Forms

- [ ] Every input has a visible `<label>`; required fields say so in text
- [ ] Right `type` and `autocomplete` (`name`, `email`, `tel`,
      `country-name`)
- [ ] Errors show next to the field, are linked by `aria-describedby`, and an
      error summary at the top gets focus on submit
- [ ] Departure radio cards are a `fieldset` with a `legend`; disabled ones
      say why ("Sold out", "Departed") in text

## Color and motion

- [ ] Text contrast at least 4.5:1 (3:1 for large text and meaningful icons
      and borders)
- [ ] Nothing is shown by color alone (status badges have text)
- [ ] Animations respect `motion-safe:` / `prefers-reduced-motion`
- [ ] Page works at 200% zoom and at 320px wide with no sideways scroll

## Map

- [ ] The text route list is always shown; the map is an extra
- [ ] The map container has a label, and the map is skipped by keyboard users
      without trapping focus
- [ ] OSM attribution is visible

## Speed (slow mobile connections)

- [ ] Leaflet loads only when the Route section is visible
      (`next/dynamic({ ssr: false })` from a client wrapper)
- [ ] No client component bigger than it needs to be; check what
      `'use client'` pulls in
- [ ] Fonts through `next/font`, with only the weights used
- [ ] Placeholders and images have a fixed aspect ratio (no layout shift)
- [ ] Filters and core pages work with JavaScript turned off

## How to check

- Keyboard: tab through the page in a real browser.
- Automated: Lighthouse in Chrome DevTools (aim for 95+ accessibility), and an
  axe scan in Playwright if `@axe-core/playwright` is installed.
- Screen reader: a quick pass with NVDA (Windows) on the booking flow when
  it changes.
