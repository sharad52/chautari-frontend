import { ButtonLink } from '@/components/ui/ButtonLink';
import { ChautariMotif } from '@/components/ui/ChautariMotif';
import { Icon } from '@/components/ui/Icon';
import type { Dictionary } from '@/i18n';

export type GuidesCtaProps = { t: Dictionary };

/** A deep green band pointing to the guides section. */
export function GuidesCta({ t }: GuidesCtaProps) {
  const g = t.home.guides;
  return (
    <section
      aria-labelledby="guides-cta-title"
      className="relative isolate overflow-hidden bg-pipal-900"
    >
      <ChautariMotif className="absolute top-1/2 -right-24 -z-10 size-[28rem] -translate-y-1/2 text-pipal-800 sm:right-0" />
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.3fr_1fr]">
        <div className="text-stone-50">
          <p className="text-sm font-semibold tracking-[0.18em] text-marigold-400 uppercase">
            {g.eyebrow}
          </p>
          <h2
            id="guides-cta-title"
            className="mt-3 font-display text-4xl font-semibold text-stone-50 sm:text-5xl"
          >
            {g.title}
          </h2>
          <p className="mt-5 max-w-xl text-lg text-pipal-100">{g.body}</p>
          <ButtonLink
            href="/guides"
            variant="highlight"
            size="lg"
            className="mt-8 focus-visible:outline-marigold-400"
          >
            {g.cta}
            <Icon name="arrowRight" className="size-5" />
          </ButtonLink>
        </div>
        <ul className="grid gap-3">
          {g.points.map((p) => (
            <li
              key={p}
              className="flex items-center gap-4 rounded-card border border-pipal-800 bg-pipal-800/50 px-5 py-4 text-lg text-stone-50"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-marigold-400 text-stone-900">
                <Icon name="check" className="size-5" strokeWidth={2.25} />
              </span>
              {p}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
