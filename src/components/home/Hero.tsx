import Image from 'next/image';
import Link from 'next/link';
import { buttonStyles } from '@/components/ui/buttonStyles';
import type { Dictionary } from '@/i18n';
import type { PhotoAsset } from '@/types/media';

export type HeroProps = {
  t: Dictionary;
  photo: PhotoAsset;
  popularSearches: Array<{ label: string; href: string }>;
};

/**
 * Full-width photo with the page's h1 and a destination search. The search is a
 * plain GET form to /destinations, so it works without JavaScript.
 */
export function Hero({ t, photo, popularSearches }: HeroProps) {
  const h = t.home.hero;
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      <Image
        src={photo.src}
        alt={photo.alt}
        fill
        sizes="100vw"
        placeholder="blur"
        preload
        fetchPriority="high"
        className="-z-20 object-cover object-center"
      />
      {/* Dark wash so white text stays readable whatever the photo does. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-stone-900/75 md:bg-transparent md:bg-linear-to-r md:from-stone-900/90 md:via-stone-900/70 md:to-stone-900/10"
      />

      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:py-28">
        <div className="max-w-xl text-stone-50">
          <p className="text-sm font-semibold tracking-widest text-marigold-400 uppercase">
            {h.eyebrow}
          </p>
          <h1
            id="hero-title"
            className="mt-3 font-display text-4xl font-semibold text-stone-50 sm:text-5xl"
          >
            {h.title}
          </h1>
          <p className="mt-4 text-lg text-stone-100">{h.lead}</p>

          <form action="/destinations" method="get" role="search" className="mt-8">
            <label htmlFor="hero-search" className="block font-semibold text-stone-50">
              {h.searchLabel}
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id="hero-search"
                name="q"
                type="search"
                autoComplete="off"
                placeholder={h.searchPlaceholder}
                className="min-h-12 w-full flex-1 rounded-control border border-stone-200 bg-stone-50 px-4 text-base text-stone-900 placeholder:text-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-400"
              />
              <button
                type="submit"
                className={buttonStyles(
                  'highlight',
                  'lg',
                  'min-h-12 focus-visible:outline-marigold-400',
                )}
              >
                {h.searchSubmit}
              </button>
            </div>
          </form>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <span id="popular-searches" className="font-semibold text-stone-100">
              {h.popularLabel}
            </span>
            <ul aria-labelledby="popular-searches" className="flex flex-wrap gap-2">
              {popularSearches.map((s) => (
                <li key={s.href}>
                  <Link
                    href={s.href}
                    className="inline-flex min-h-11 items-center rounded-full border border-stone-50/60 px-4 font-semibold text-stone-50 hover:bg-stone-50 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-400"
                  >
                    {s.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <p className="absolute right-2 bottom-2 rounded-control bg-stone-900/80 px-2 py-1 text-xs text-stone-100">
        <a
          href={photo.credit.sourceUrl}
          rel="noopener"
          className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-marigold-400"
        >
          {t.photo.credit(photo.credit.author, photo.credit.license)}
        </a>
      </p>
    </section>
  );
}
