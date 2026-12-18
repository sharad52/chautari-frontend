import Image from 'next/image';
import Link from 'next/link';
import { buttonStyles } from '@/components/ui/buttonStyles';
import { PhotoCredit } from '@/components/ui/PhotoCredit';
import { Icon } from '@/components/ui/Icon';
import type { Dictionary } from '@/i18n';
import type { PhotoAsset } from '@/types/media';

export type HeroStat = { value: number; label: string };

export type HeroProps = {
  t: Dictionary;
  photo: PhotoAsset;
  popularSearches: Array<{ label: string; href: string }>;
  /** Real counts from the data, so the numbers never overstate. */
  stats: HeroStat[];
};

/**
 * Full-height photo with the page's h1 and a destination search. The search is a
 * plain GET form to /destinations, so it works without JavaScript.
 */
export function Hero({ t, photo, popularSearches, stats }: HeroProps) {
  const h = t.home.hero;
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate flex min-h-[min(92svh,56rem)] items-end overflow-hidden"
    >
      <Image
        src={photo.src}
        alt={photo.alt}
        fill
        sizes="100vw"
        placeholder="blur"
        preload
        fetchPriority="high"
        className="-z-20 object-cover object-center motion-safe:animate-[hero-zoom_18s_ease-out_both]"
      />
      {/* Dark wash so light text stays readable whatever the photo does. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-t from-stone-900/95 via-stone-900/55 to-stone-900/20"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 hidden bg-linear-to-r from-stone-900/70 via-stone-900/20 to-transparent md:block"
      />

      <div className="mx-auto w-full max-w-6xl px-4 pt-28 pb-24 sm:px-6 sm:pb-28 lg:pb-32">
        <div className="max-w-3xl text-stone-50">
          <p className="inline-flex items-center gap-2 rounded-full border border-stone-50/30 bg-stone-900/40 px-3 py-1 text-sm font-semibold tracking-[0.18em] text-marigold-400 uppercase">
            <Icon name="compass" className="size-4" />
            {h.eyebrow}
          </p>
          <h1
            id="hero-title"
            className="mt-5 font-display text-5xl leading-[1.05] font-semibold text-stone-50 sm:text-6xl lg:text-7xl"
          >
            {h.title}
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-stone-100 sm:text-xl">{h.lead}</p>

          <form action="/destinations" method="get" role="search" className="mt-10 max-w-2xl">
            <label htmlFor="hero-search" className="block font-semibold text-stone-50">
              {h.searchLabel}
            </label>
            <div className="mt-3 flex flex-col gap-2 rounded-panel bg-stone-25 p-2 shadow-lift sm:flex-row sm:items-center sm:rounded-full">
              <div className="flex flex-1 items-center gap-3 pl-4">
                <Icon name="search" className="size-5 text-stone-700" />
                <input
                  id="hero-search"
                  name="q"
                  type="search"
                  autoComplete="off"
                  placeholder={h.searchPlaceholder}
                  className="min-h-12 w-full bg-transparent text-base text-stone-900 placeholder:text-stone-700 focus-visible:outline-none"
                />
              </div>
              <button type="submit" className={buttonStyles('primary', 'lg', 'min-h-12')}>
                {h.searchSubmit}
                <Icon name="arrowRight" className="size-5" />
              </button>
            </div>
          </form>

          <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
            <span id="popular-searches" className="font-semibold text-stone-100">
              {h.popularLabel}
            </span>
            <ul aria-labelledby="popular-searches" className="flex flex-wrap gap-2">
              {popularSearches.map((s) => (
                <li key={s.href}>
                  <Link
                    href={s.href}
                    className="inline-flex min-h-11 items-center rounded-full border border-stone-50/40 bg-stone-900/30 px-4 font-semibold text-stone-50 backdrop-blur-sm hover:bg-stone-50 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-400 motion-safe:transition-colors"
                  >
                    {s.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <dl
            aria-label={t.home.stats.label}
            className="mt-12 grid max-w-2xl grid-cols-2 gap-x-8 gap-y-4 border-t border-stone-50/25 pt-6 sm:grid-cols-4"
          >
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse">
                <dt className="text-sm text-stone-100">{s.label}</dt>
                <dd className="font-display text-3xl font-semibold text-stone-50 tabular-nums">
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <PhotoCredit photo={photo} t={t} className="bottom-15" />
    </section>
  );
}
