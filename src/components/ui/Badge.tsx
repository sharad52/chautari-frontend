import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type BadgeTone = 'neutral' | 'green' | 'marigold' | 'brick';

export type BadgeProps = {
  /** Badges always carry text, so meaning never depends on color alone. */
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
};

const tones: Record<BadgeTone, string> = {
  neutral: 'border-stone-200 bg-stone-100 text-stone-700',
  green: 'border-pipal-100 bg-pipal-100 text-pipal-800',
  marigold: 'border-marigold-400 bg-marigold-100 text-stone-900',
  brick: 'border-brick-100 bg-brick-100 text-brick-700',
};

export function Badge({ children, tone = 'neutral', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-sm font-semibold',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
