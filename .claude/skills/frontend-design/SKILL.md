---
name: frontend-design
description: "Visual design rules for Chautari: Tailwind v4 @theme tokens (warm stone, pipal-leaf green, marigold, brick red), type, spacing, the chautari motif, photo placeholders and WCAG AA contrast. Use before styling or restyling any page or component, adding colors or fonts, building empty states, cards, hero sections or the logo, or whenever a UI starts to look generic."
---

# Chautari frontend design

The site is **himalayanstoriestrek**, a trekking and tourism site for Nepal
("Chautari" is the internal project name, never shown). It should feel calm,
warm, solid and trustworthy, with clear prices: a travel guidebook. Avoid the
generic SaaS look (purple gradients, glassy cards, emoji icons).

## Tokens: the only source of color, type and radius

All tokens live in `src/app/globals.css` in a Tailwind v4 `@theme` block. Never
put raw hex values, `rgb()` or arbitrary values like `bg-[#abc]` in components.
If a token is missing, add it to `@theme` first, then use the class.

```css
@import "tailwindcss";

@theme {
  /* stone: page, surfaces, text */
  --color-stone-25:  #fffdf8;  /* paper: cards, panels, inputs */
  --color-stone-50:  #faf7f2;  /* page background */
  --color-stone-100: #f2ece2;  /* raised surface */
  --color-stone-200: #e4dacb;  /* borders */
  --color-stone-300: #d3c6b3;  /* stronger decorative borders */
  --color-stone-500: #8a7d6b;  /* muted, large text or decoration only */
  --color-stone-700: #4f4537;  /* secondary text */
  --color-stone-900: #2a241c;  /* body text */

  /* pipal-leaf green: brand, links, primary actions */
  --color-pipal-100: #e3efdc;
  --color-pipal-600: #3f6b2f;
  --color-pipal-700: #335726;
  --color-pipal-800: #27441d;
  --color-pipal-900: #1a2e13;  /* deep bands: footer, guide header */

  /* marigold: highlights, price emphasis, focus ring */
  --color-marigold-100: #fdf0cf;
  --color-marigold-400: #f2b324;
  --color-marigold-600: #a87407;  /* ≥3:1 as a focus ring on stone-50 and stone-100 */

  /* brick red: errors, sold out, warnings */
  --color-brick-100: #f7e1dc;
  --color-brick-600: #a63a2a;
  --color-brick-700: #862e21;

  --font-sans: var(--font-body), ui-sans-serif, system-ui, sans-serif;
  --font-display: var(--font-heading), ui-serif, Georgia, serif;

  --radius-card: 1rem;
  --radius-control: 0.625rem;
  --radius-panel: 1.5rem;

  --shadow-soft: …;  /* resting cards */
  --shadow-lift: …;  /* hover, overlapping panels, menus */
}
```

The hex values are a starting point. If you change one, check contrast again
(see below). Keep the names stable, because components use them.

## Astryx

Base components come from Astryx (`@astryxdesign/core`), themed to look like
Chautari.

- The theme is `src/themes/source/chautari.ts`. It points at the `@theme`
  tokens above, so change colors there, not in the theme. After editing the
  theme run `npm run theme` and commit `src/themes/built/`.
- Use our wrappers in `src/components/ui/` (Button, ButtonLink, Card, Badge,
  EmptyState) first, then Astryx directly (Banner, TextInput, TextArea,
  Stepper). Read `npx astryx component <Name>` before using a new one.
- Custom look for one kind of part goes in the theme's `components` block.
- Filter and search forms keep native inputs and selects: they must work with
  JavaScript off, and Astryx's Selector does not.
- The `@layer` line must stay first in `globals.css`, and `globals.css` must
  stay the first import in `layout.tsx`.

## Usage rules

- Body text is `text-stone-900` on `bg-stone-50`. Secondary text is
  `text-stone-700`. `stone-500` is only for large text or decoration.
- Primary action: `bg-pipal-700 text-stone-50 hover:bg-pipal-800`. One primary
  action per view.
- Marigold marks what the eye should find: "from" prices, highlights, the focus
  ring. Never use it for body text on a light background.
- Brick is only for errors, sold out, cancelled and destructive actions. Always
  pair it with text or an icon, never color alone.
- Focus: every interactive element gets
  `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600`.
  Never remove an outline without replacing it.

## Type

- Fonts are self-hosted with `next/font` in `src/app/layout.tsx`: a sturdy
  serif, Fraunces, for headings (`--font-heading`) and a readable sans for body
  (`--font-body`). Use `display: 'swap'` and load only the weights you use.
- Scale: `text-sm` meta, `text-base` body (16px minimum), `text-lg` lead,
  `text-2xl` / `text-3xl` / `text-4xl` headings in `font-display`.
- Prose width: `max-w-prose`. Prices and tables: `tabular-nums`.
- One `h1` per page. Never skip heading levels.

## Layout and spacing

- Mobile first. Many users are on slow phones. Design at 360px wide, then add
  `sm:` / `md:` / `lg:`.
- Page container: `mx-auto max-w-6xl px-4 sm:px-6`.
- Use the default 4px spacing scale. Between sections: `py-12 sm:py-16`.
  Inside cards: `p-4 sm:p-6`.
- Cards: `rounded-card border border-stone-200 bg-stone-25 shadow-soft`. Cards
  that are links lift to `shadow-lift` on hover. Buttons are pills.
- Page tops: destination and package pages use a full-width photo with a dark
  gradient and an overlapping facts panel (`rounded-panel shadow-lift`). Lists,
  booking and lookup use `PageHeader`.
- The site header is sticky and 64px tall: sticky content starts at `top-16` or
  lower, and anchor targets need a `scroll-mt`.
- Icons come from `src/components/ui/Icon.tsx`. Add new ones there.
- Touch targets at least 44×44px.

## Logo, motif and imagery

- Logo: `BrandMark` (sunrise, twin-summit peak, tiered pagoda) with `Wordmark`,
  in `src/components/brand/`. The favicon `src/app/icon.svg` is the same drawing.
- `HimalayaMotif` is the line version, in `currentColor`: watermarks, empty
  states and photo placeholders.
- `PrayerFlags` is the five-color strip on the header and footer. Use it only there.
- The logo and wordmark may use brick; elsewhere brick still means a problem.
- Photos come from the media library through the server API. The mock seeds
  it from local files in `src/assets/photos`, listed with their credits in
  `src/server/api/mock/photos.ts`: stand-ins the owner will replace. Show the
  credit over full-width photos with `PhotoCredit`. If a place has no photo, use
  `PhotoPlaceholder` at a fixed aspect ratio. Never hotlink images.
- Guides have no portraits: use `GuideAvatar` (initials).
- Decorative SVGs get `aria-hidden="true"`. Meaningful ones get a `<title>`.

## Honesty in the UI

- No "sample data" badges, notes or notices: the content is the owner's
  starting content, loaded into the backend and edited in the admin panel
  (owner's decision, 2026-12-25).
- Prices always show their currency through `formatMoney`. Never convert
  currencies and never show a price without its currency.
- No fake ratings, reviews, licence numbers or "only 2 left!" pressure. Show
  seats left as a plain fact.

## Contrast

Text meets WCAG AA: 4.5:1 for normal text, 3:1 for large text (24px+, or 19px+
bold) and for borders and icons that carry meaning. When you add or change a
color pair, compute the ratio (a small Node script with the WCAG relative
luminance formula is enough) and note it in the commit or PR.

## Checklist before finishing a styling change

- [ ] No raw colors or arbitrary color values in components
- [ ] Checked at 360px, 768px and 1280px
- [ ] Focus ring visible on every interactive element
- [ ] Contrast checked for any new color pair
- [ ] No layout shift from images or placeholders
- [ ] Still readable with the fallback font
