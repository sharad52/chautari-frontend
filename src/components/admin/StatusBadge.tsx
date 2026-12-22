import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { getDictionary } from '@/i18n';
import type { ContentStatus } from '@/lib/schemas';

const tones: Record<ContentStatus, BadgeTone> = {
  draft: 'marigold',
  published: 'green',
  archived: 'neutral',
};

/** Draft, Published or Archived: always in words, never by colour alone. */
export function StatusBadge({ status }: { status: ContentStatus }) {
  return <Badge label={getDictionary('en').admin.status[status]} tone={tones[status]} />;
}
