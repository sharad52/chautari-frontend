import { Avatar } from '@astryxdesign/core/Avatar';

export type GuideAvatarProps = {
  name: string;
  size?: 'md' | 'lg';
  className?: string;
};

/** Initials in a green disc: no stock portraits for invented people. */
export function GuideAvatar({ name, size = 'md', className }: GuideAvatarProps) {
  // The name is always written beside it, so it is hidden from screen readers.
  return (
    <span aria-hidden="true" className="shrink-0">
      <Avatar
        name={name.replace(/\./g, '')}
        size={size === 'lg' ? 128 : 60}
        tooltip={false}
        className={className}
      />
    </span>
  );
}
