import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'inverse' | 'highlight';
export type ButtonSize = 'md' | 'lg';

const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-control font-semibold transition-colors ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 ' +
  'disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-pipal-700 text-stone-50 hover:bg-pipal-800',
  secondary: 'border border-pipal-700 bg-stone-50 text-pipal-700 hover:bg-pipal-100',
  ghost: 'text-pipal-700 underline-offset-4 hover:bg-stone-100 hover:underline',
  /** On dark green or stone bands. */
  inverse: 'bg-stone-50 text-pipal-800 hover:bg-pipal-100',
  /** The single action on a photo (hero search): marigold stands out on any image. */
  highlight: 'bg-marigold-400 text-stone-900 hover:bg-marigold-100',
};

const sizes: Record<ButtonSize, string> = {
  md: 'px-4 py-2 text-base',
  lg: 'px-6 py-3 text-lg',
};

/** Shared by Button and ButtonLink so a link that looks like a button stays a link. */
export function buttonStyles(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn(base, variants[variant], sizes[size], className);
}
