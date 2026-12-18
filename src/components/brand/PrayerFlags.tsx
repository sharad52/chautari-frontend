import { cn } from '@/lib/cn';

const flags = ['bg-lungta-600', 'bg-stone-200', 'bg-brick-600', 'bg-pipal-600', 'bg-marigold-400'];

/** A strip in the five prayer-flag colors, in their traditional order. */
export function PrayerFlags({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('flex h-1', className)}>
      {flags.map((f) => (
        <span key={f} className={cn('flex-1', f)} />
      ))}
    </div>
  );
}
