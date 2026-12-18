---
name: ui-component
description: "How to build a reusable React 19 component for Chautari in src/components (ui, layout, destinations, packages, booking, guides, map): file layout, props, server vs client, Tailwind token classes, accessible markup, i18n text and tests. Use when creating, splitting or refactoring a component such as Button, Card, Field, Badge, EmptyState, PriceTag, DestinationCard or a booking step."
---

# Building a component

## Where it goes

- `src/components/ui/` holds generic building blocks with no domain knowledge:
  Button, Badge, Card, Field, Select, EmptyState, ErrorState, PhotoPlaceholder,
  SampleDataBadge. They never import from `@/lib/api` or `@/types/domain`.
- `src/components/<feature>/` holds domain components (DestinationCard,
  PriceTag, DayPlan, BookingFlow…). They take domain types as props.
- `src/components/layout/` holds Header, Footer, SkipLink, Breadcrumbs.
- One component per file, named export, file name = component name
  (`PriceTag.tsx` exports `PriceTag`). No default exports, no barrel files.

## Server or client

- Default is a server component: no `'use client'`, no hooks, no event
  handlers. Most components should stay this way.
- Add `'use client'` only when it needs state, effects, browser APIs or event
  handlers. Keep that component small and push static markup into server
  children passed as `children`.
- Client components get plain serializable props (no functions from a server
  parent, no class instances, no `Date` objects: pass ISO strings).

## Props

- Type props with an exported `type <Name>Props`. Extend the native element's
  props when the component wraps one:

  ```tsx
  type ButtonProps = React.ComponentProps<'button'> & {
    variant?: 'primary' | 'secondary' | 'ghost';
  };

  export function Button({ variant = 'primary', className, ...rest }: ButtonProps) {
    return <button className={cn(base, variants[variant], className)} {...rest} />;
  }
  ```

- React 19: `ref` is a normal prop. Do not use `forwardRef`.
- Text comes in through props or the dictionary, never hard-coded in a
  component. Labels for icons and buttons are required props, not optional.
- Money is a `Money` object and is shown with `formatMoney`. Dates are ISO
  strings shown with `formatDate`.

## Styling

- Tailwind classes using the tokens in the `frontend-design` skill only. No
  inline `style`, no CSS modules, no raw hex.
- Variants are a plain object map of class strings. Merge with a small `cn()`
  helper in `src/lib/cn.ts` only if one exists or is added on purpose; do not
  add a dependency for it without asking.
- Accept `className` on the root element so a parent can control layout
  (margin, width). Do not put outer margins inside the component.

## Accessibility (non-negotiable)

- Use the right element: `<button>` for actions, `<a>`/`<Link>` for
  navigation, `<ul>` for lists of cards, `<fieldset>`+`<legend>` for radio card
  groups.
- Every form control has a visible `<label>`. Errors are linked with
  `aria-describedby` and announced (`aria-live="polite"` on the error summary).
- Icon-only buttons have an `aria-label`. Decorative SVGs have
  `aria-hidden="true"`.
- Disabled choices (past or sold-out departures) stay visible with the reason
  in text, not only greyed out.
- Run through the `a11y-review` checklist.

## States

Every data component handles: normal, empty (use `EmptyState`), and error (use
`ErrorState`). Loading is handled by the route's `loading.tsx` or a `Suspense`
fallback of the same size.

## Tests

- Pure logic used by the component goes in `src/lib` with a Vitest unit test.
- Client components get a Vitest + Testing Library test next to them
  (`PriceTag.test.tsx`): query by role and label, not by class or test id.
- Server components that fetch are covered by Playwright, not Vitest.
