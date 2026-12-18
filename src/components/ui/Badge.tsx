import {
  Badge as AstryxBadge,
  type BadgeProps as AstryxBadgeProps,
} from '@astryxdesign/core/Badge';
import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'green' | 'marigold' | 'brick';

export type BadgeProps = {
  /** Badges always carry text, so meaning never depends on color alone. */
  label: string;
  icon?: ReactNode;
  tone?: BadgeTone;
  className?: string;
};

const variants: Record<BadgeTone, AstryxBadgeProps['variant']> = {
  neutral: 'neutral',
  green: 'success',
  marigold: 'warning',
  brick: 'error',
};

export function Badge({ label, icon, tone = 'neutral', className }: BadgeProps) {
  return <AstryxBadge label={label} icon={icon} variant={variants[tone]} className={className} />;
}
