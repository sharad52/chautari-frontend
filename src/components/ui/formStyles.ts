/**
 * Shared classes for native inputs and selects, so every control looks and focuses the same.
 * `form-control` gives selects their arrow (globals.css).
 */
export const controlStyles =
  'form-control block min-h-12 w-full rounded-control border border-stone-500 bg-stone-25 px-4 py-2.5 text-base text-stone-900 ' +
  'hover:border-stone-900 motion-safe:transition-colors motion-safe:duration-200 [&:is(select)]:pr-11 [&:is(select)]:text-ellipsis ' +
  'placeholder:text-stone-700 focus-visible:border-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 ' +
  'disabled:cursor-not-allowed disabled:border-stone-300 disabled:bg-stone-100 disabled:text-stone-700 ' +
  'aria-invalid:border-brick-600 aria-invalid:bg-brick-100';

export const labelStyles = 'block text-base leading-snug font-semibold text-stone-900';
