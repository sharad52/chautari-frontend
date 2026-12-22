import { Avatar } from '@astryxdesign/core/Avatar';

export type GuideAvatarProps = {
  name: string;
  /** The guide's photo; without one, their initials. */
  photoUrl?: string | null | undefined;
  size?: 'md' | 'lg';
  className?: string;
};

/** Initials in a green disc: no stock portraits for invented people. */
export function GuideAvatar({ name, photoUrl, size = 'md', className }: GuideAvatarProps) {
  // The name is always written beside it, so it is hidden from screen readers.
  return (
    <span aria-hidden="true" className="shrink-0">
      <Avatar
        name={name.replace(/\./g, '')}
        {...(photoUrl ? { src: photoUrl, alt: '' } : {})}
        size={size === 'lg' ? 128 : 60}
        tooltip={false}
        className={className}
      />
    </span>
  );
}
