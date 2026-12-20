# Design system: Trail Guidebook

Chosen 2026-12-20 (direction A). Warm, calm and story-led, like a printed travel guidebook:
people pick a trek with their heart first, then check the facts. "Chautari" is the internal project
name; the site shows **himalayanstoriestrek**.

**Where the values live.** Tokens are defined once, in the `@theme` block of `src/app/globals.css`.
The Astryx theme (`src/themes/source/chautari.ts`) points at them. This file explains how to use
them. The values below are for reference: if they differ, `globals.css` is right. Do not add a
second set of tokens.

## Color

| Role                     | Token                          | Value                |
| ------------------------ | ------------------------------ | -------------------- |
| Page                     | `stone-50`                     | `#faf7f2`            |
| Cards, inputs, navbar    | `stone-25`                     | `#fffdf8`            |
| Raised or quiet surface  | `stone-100`                    | `#f2ece2`            |
| Dividers, card borders   | `stone-200`                    | `#e4dacb`            |
| Input and button borders | `stone-500`                    | `#8a7d6b`            |
| Secondary text           | `stone-700`                    | `#4f4537`            |
| Text                     | `stone-900`                    | `#2a241c`            |
| Main action, links       | `pipal-700`                    | `#335726`            |
| Hover, then pressed      | `pipal-800`, `pipal-900`       | `#27441d`, `#1a2e13` |
| Soft green               | `pipal-100`                    | `#e3efdc`            |
| Dark bands, footer       | `pipal-900`                    | `#1a2e13`            |
| Highlight                | `marigold-400`                 | `#f2b324`            |
| Focus ring               | `marigold-600`, on dark `-400` | `#a87407`            |
| Errors only              | `brick-700` on `brick-100`     | `#862e21`            |

- The site is light only.
- Text needs 4.5:1; large text, input borders and focus rings need 3:1. Run `npm run contrast`.
- Text over a photo needs a dark wash, checked against the real photo.

## Type

- Headings: Fraunces (`font-display`), semi-bold. Body: Source Sans 3 (`font-sans`), 16px minimum.
- Page titles: `text-title` (36px) on phones, `sm:text-title-lg` (56px) on larger screens.
- Section titles: `text-3xl sm:text-4xl`. Card titles: `text-2xl`.
- Prices, dates and altitudes: `tabular-nums`.

## Spacing, shape and depth

- Inside cards: `p-card` (24px).
- Between sections: `py-section` (64px) on phones, `sm:py-section-lg` (96px) on larger screens.
- Page width: `max-w-6xl px-4 sm:px-6`.
- Corners: cards `rounded-card` (16px), inputs `rounded-control` (10px), buttons are pills.
- Depth: cards rest on `shadow-soft` and lift to `shadow-lift` on hover if they are links.
- Motion: 200 to 300ms, only behind `motion-safe:`.

## Components

**Buttons** (`ui/Button`, `ui/ButtonLink`; look set in the Astryx theme)

- One filled green button per view. Everything else is secondary (paper with a visible border) or ghost.
- `highlight` (marigold) is only for dark green bands.
- At least 44px tall.

**Inputs** (`ui/formStyles.ts` for native controls, Astryx `TextInput` and `TextArea` for client forms)

- 48px tall or more, visible label above, hint and error below.
- The border is always visible. It darkens on hover, and focus adds the marigold ring.

**Cards** (`ui/Card`; link cards share `ui/cardStyles.ts`)

- Paper surface, thin border, soft shadow. The title is the only link and covers the whole card.
- Order: where or who, title, facts between thin rules, then price.
- The arrow or "See package" cue is outlined, and fills when the card is hovered or focused.

**Navbar** (`layout/Header`, `layout/MobileNav`)

- 64px tall and sticky, `z-40`, so the skip link (`z-50`) shows above it.
- Plain text links with a marigold underline for the current section. "Find my booking" is outlined,
  so it does not compete with the page's main action.

**Footer** (`layout/Footer`)

- Dark green band: brand and promise, then links, then the sample-data notice and credits.

## Avoid

- Gradients, glass effects and emoji as decoration.
- Several filled buttons in one list.
- Brick red for anything except problems (the logo is the exception).
- Invented ratings, reviews or urgency.
