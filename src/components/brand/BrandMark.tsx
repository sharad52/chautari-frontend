import { cn } from '@/lib/cn';
import { brandShapes } from './brandShapes';

/** The round logo scene. Decorative: the name is always written beside it. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0 overflow-hidden rounded-full', className)}
    >
      {brandShapes.map((s, i) => (
        <path key={i} d={s.d} fill={`var(--color-${s.token})`} />
      ))}
    </svg>
  );
}
