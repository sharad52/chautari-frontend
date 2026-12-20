import { Icon, type IconName } from '@/components/ui/Icon';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import type { SocialLink, SocialName } from '@/lib/contact-env';

export type SocialLinksProps = {
  t: Dictionary;
  links: SocialLink[];
  /** tiles: icon and name, on light pages. icons: round icons, on the dark footer. */
  variant?: 'tiles' | 'icons';
  className?: string;
};

const icons: Record<SocialName, IconName> = {
  facebook: 'facebook',
  instagram: 'instagram',
  youtube: 'youtube',
  tiktok: 'tiktok',
  x: 'xSocial',
  tripadvisor: 'tripadvisor',
};

const looks = {
  tiles:
    'flex min-h-12 items-center gap-2 rounded-control border border-stone-500 bg-stone-25 px-1 py-1.5 text-sm max-sm:flex-col max-sm:gap-0.5 font-semibold text-pipal-800 hover:border-pipal-700 hover:bg-pipal-100 focus-visible:outline-marigold-600 sm:px-4 sm:text-base',
  icons:
    'flex size-11 items-center justify-center rounded-full border border-pipal-100 text-stone-50 hover:border-marigold-400 hover:text-marigold-400 focus-visible:outline-marigold-400',
};

/** Our pages on social networks, from the environment settings. Each opens in a new tab. */
export function SocialLinks({ t, links, variant = 'tiles', className }: SocialLinksProps) {
  const l = t.social;
  if (links.length === 0) return null;
  return (
    <ul
      aria-label={l.label}
      className={cn(
        variant === 'tiles' ? 'grid grid-cols-3 gap-2' : 'flex flex-wrap gap-2',
        className,
      )}
    >
      {links.map(({ name, url }) => (
        <li key={name}>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              looks[variant],
              'focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:transition-colors',
            )}
          >
            <Icon name={icons[name]} />
            <span className={variant === 'icons' ? 'sr-only' : undefined}>{l.names[name]}</span>
            <span className="sr-only"> {l.newTab}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
