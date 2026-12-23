import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { controlStyles } from '@/components/ui/formStyles';
import { Icon } from '@/components/ui/Icon';
import { PhotoCredit } from '@/components/ui/PhotoCredit';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import type { PhotoAsset } from '@/types/media';

export type HeroProps = {
  t: Dictionary;
  /** The owner's text from the homepage settings; labels come from the dictionary. */
  eyebrow: string;
  title: string;
  lead: string;
  searchPlaceholder: string;
  photo: PhotoAsset | null;
  popularSearches: Array<{ label: string; href: string }>;
};

/**
 * The page's h1 and a destination search. Phones: photo, then text on solid
 * green. From md: text over a dark wash. The search is a plain GET form to
 * /destinations, so it works without JavaScript.
 */
export function Hero({
  t,
  eyebrow,
  title,
  lead,
  searchPlaceholder,
  photo,
  popularSearches,
}: HeroProps) {
  const h = t.home.hero;
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate flex flex-col overflow-hidden bg-pipal-900 md:min-h-144"
    >
      {photo ? (
        <div className="relative aspect-5/2 md:absolute md:inset-0 md:aspect-auto">
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            sizes="100vw"
            placeholder={photo.src.blurDataURL ? 'blur' : 'empty'}
            preload
            fetchPriority="high"
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 hidden bg-linear-to-r from-stone-900/95 via-stone-900/80 via-60% to-stone-900/20 md:block"
          />
          <PhotoCredit photo={photo} t={t} className="bottom-2!" />
        </div>
      ) : null}

      {/* Lets clicks through to the photo credit; the controls take them back. */}
      <div className="pointer-events-none relative mx-auto w-full max-w-6xl px-4 pt-4 pb-5 sm:px-6 md:my-auto md:py-section">
        <div className="text-stone-50 md:max-w-md lg:max-w-2xl">
          <p className="hidden items-center gap-2 font-semibold text-marigold-400 md:flex">
            <Icon name="compass" className="size-5" />
            {eyebrow}
          </p>
          <h1
            id="hero-title"
            className="font-display text-title font-semibold text-stone-50 sm:text-title-lg md:mt-3"
          >
            {title}
          </h1>
          <p className="mt-2 text-lg text-stone-100 md:mt-4 md:text-xl">{lead}</p>

          <form
            action="/destinations"
            method="get"
            role="search"
            className="pointer-events-auto mt-4 max-w-xl md:mt-8"
          >
            <label htmlFor="hero-search" className="block font-semibold text-stone-50">
              {h.searchLabel}
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="hero-search"
                name="q"
                type="search"
                autoComplete="off"
                placeholder={searchPlaceholder || undefined}
                className={cn(controlStyles, 'min-w-0 flex-1')}
              />
              <Button type="submit" variant="highlight" label={h.searchSubmit} />
            </div>
          </form>

          <div className="mt-5 hidden flex-wrap items-center gap-x-5 text-stone-100 md:flex">
            <span id="popular-searches">{h.popularLabel}</span>
            <ul aria-labelledby="popular-searches" className="flex flex-wrap gap-x-5">
              {popularSearches.map((s) => (
                <li key={s.href}>
                  <Link
                    href={s.href}
                    className="pointer-events-auto inline-flex min-h-11 items-center rounded-control font-semibold text-stone-50 underline decoration-stone-300 underline-offset-4 hover:decoration-marigold-400 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-400"
                  >
                    {s.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
