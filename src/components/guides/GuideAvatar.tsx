import { cn } from '@/lib/cn';

export type GuideAvatarProps = {
  name: string;
  size?: 'md' | 'lg';
  className?: string;
};

/** Initials in a green disc: no stock portraits for invented people. */
export function GuideAvatar({ name, size = 'md', className }: GuideAvatarProps) {
  const initials = name
    .replace(/[^\p{L}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-pipal-700 font-display font-semibold text-stone-50 ring-4 ring-pipal-100',
        size === 'lg' ? 'size-28 text-4xl' : 'size-14 text-xl',
        className,
      )}
    >
      {initials}
    </span>
  );
}
