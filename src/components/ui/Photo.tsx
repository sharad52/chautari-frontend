import Image, { type StaticImageData } from 'next/image';
import { cn } from '@/lib/cn';

export type PhotoProps = {
  src: StaticImageData;
  alt: string;
  /** How wide the photo is shown at each breakpoint, so the browser picks a small enough file. */
  sizes: string;
  /** card = 4:3, header = 16:9. A fixed box means nothing shifts while the photo loads. */
  ratio?: 'card' | 'header';
  /** Only for the one photo that is the largest thing on first view. */
  preload?: boolean;
  className?: string;
  imageClassName?: string;
};

/** A self-hosted photo in a fixed-ratio box, with a blurred preview while it loads. */
export function Photo({
  src,
  alt,
  sizes,
  ratio = 'card',
  preload = false,
  className,
  imageClassName,
}: PhotoProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden bg-stone-200',
        ratio === 'card' ? 'aspect-4/3' : 'aspect-video',
        className,
      )}
    >
      <Image
        src={src}
        alt={alt}
        sizes={sizes}
        fill
        placeholder="blur"
        preload={preload}
        fetchPriority={preload ? 'high' : undefined}
        className={cn('object-cover', imageClassName)}
      />
    </div>
  );
}
