import Image from 'next/image';
import type { ReactNode } from 'react';
import { PhotoCredit } from '@/components/ui/PhotoCredit';
import type { Dictionary } from '@/i18n';
import type { PhotoAsset } from '@/types/media';

export type PhotoHeaderProps = {
  photo: PhotoAsset | null;
  /** Usually inverse Breadcrumbs. */
  breadcrumbs: ReactNode;
  /** The h1 and the lines around it. Links in here need `pointer-events-auto`. */
  children: ReactNode;
  t: Dictionary;
};

/**
 * Top of a detail page. Phones: photo, then text on solid green. From md: text
 * over a dark wash on the photo, with room below for the facts to overlap.
 */
export function PhotoHeader({ photo, breadcrumbs, children, t }: PhotoHeaderProps) {
  return (
    <header className="relative isolate max-md:order-first flex flex-col overflow-hidden bg-pipal-900 md:min-h-128">
      <div className="z-10 mx-auto w-full max-w-6xl px-4 py-1 sm:px-6 md:pt-4">{breadcrumbs}</div>
      {photo ? (
        <div className="relative aspect-2/1 md:absolute md:inset-0 md:aspect-auto">
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            sizes="100vw"
            placeholder="blur"
            preload
            fetchPriority="high"
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 hidden bg-linear-to-r from-stone-900/95 via-stone-900/80 via-60% to-stone-900/20 md:block"
          />
          <PhotoCredit photo={photo} t={t} className="max-md:bottom-2!" />
        </div>
      ) : null}
      <div className="pointer-events-none relative mx-auto mt-auto w-full max-w-6xl px-4 pt-1 pb-5 sm:px-6 md:pt-12 md:pb-24">
        {children}
      </div>
    </header>
  );
}
