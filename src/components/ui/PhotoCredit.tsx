import type { Dictionary } from '@/i18n';

import { cn } from '@/lib/cn';
import type { PhotoAsset } from '@/types/media';

export type PhotoCreditProps = {
  photo: PhotoAsset;
  t: Dictionary;
  className?: string;
};

/**
 * Author and licence over a full-width photo. The licences require it to be
 * readable, so it sits above the panel that overlaps the photo's lower edge.
 */
export function PhotoCredit({ photo, t, className }: PhotoCreditProps) {
  if (!photo.credit) return null;
  return (
    <p
      className={cn(
        'absolute right-3 bottom-18 rounded-full bg-stone-900/80 px-3 py-1 text-xs text-stone-100',
        className,
      )}
    >
      <a
        href={photo.credit.sourceUrl}
        rel="noopener"
        className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-marigold-400"
      >
        {t.photo.credit(photo.credit.author, photo.credit.license)}
      </a>
    </p>
  );
}
