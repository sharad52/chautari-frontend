import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'inverse' | 'highlight';
export type ButtonSize = 'sm' | 'md' | 'lg';

const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap ' +
  'motion-safe:transition-[background-color,color,box-shadow,transform] motion-safe:duration-200 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 ' +
  'disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-pipal-700 text-stone-50 shadow-soft hover:bg-pipal-800 hover:shadow-lift motion-safe:active:translate-y-px',
  secondary:
    'border border-stone-300 bg-stone-25 text-pipal-800 hover:border-pipal-700 hover:bg-pipal-100',
  ghost: 'text-pipal-700 hover:bg-pipal-100 hover:text-pipal-800',
  /** On dark green bands and photos. */
  inverse: 'bg-stone-50 text-pipal-800 shadow-soft hover:bg-pipal-100',
  /** The single action on a photo (hero search): marigold stands out on any image. */
  highlight: 'bg-marigold-400 text-stone-900 shadow-soft hover:bg-marigold-100',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'px-4 py-2 text-sm',
  md: 'px-5 py-2.5 text-base',
  lg: 'px-7 py-3 text-lg',
};

/** Shared by Button and ButtonLink so a link that looks like a button stays a link. */
export function buttonStyles(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn(base, variants[variant], sizes[size], className);
}
