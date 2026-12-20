/**
 * Shared classes for cards whose title link covers the whole card (destination,
 * package, guide). The card shows the focus ring, so the link can drop its own.
 * Only the title link (inside the h2 or h3) lights up the card; a second button does not.
 */
export const linkCardStyles =
  'group relative rounded-card border border-stone-200 bg-stone-25 shadow-soft ' +
  'hover:border-stone-300 hover:shadow-lift motion-safe:transition-[box-shadow,border-color] motion-safe:duration-300 ' +
  'has-[:is(h2,h3)>a:focus-visible]:outline-2 has-[:is(h2,h3)>a:focus-visible]:outline-offset-2 has-[:is(h2,h3)>a:focus-visible]:outline-marigold-600';

export const cardLinkStyles =
  'underline-offset-4 after:absolute after:inset-0 after:rounded-card group-hover:text-pipal-700 group-hover:underline group-hover:decoration-2 focus-visible:outline-none';

/** The "open this card" cue: outlined at rest, filled while the card is hovered or focused. */
export const cardCueStyles =
  'border border-stone-500 text-pipal-800 motion-safe:transition-colors motion-safe:duration-200 ' +
  'group-hover:border-pipal-700 group-hover:bg-pipal-700 group-hover:text-stone-50 ' +
  'group-has-[:is(h2,h3)>a:focus-visible]:border-pipal-700 group-has-[:is(h2,h3)>a:focus-visible]:bg-pipal-700 group-has-[:is(h2,h3)>a:focus-visible]:text-stone-50';
