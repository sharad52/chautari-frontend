import { ButtonLink } from '@/components/ui/ButtonLink';
import { ChautariMotif } from '@/components/ui/ChautariMotif';
import type { Dictionary } from '@/i18n';

export type GuidesCtaProps = { t: Dictionary };

/** A green band pointing to the guides section. */
export function GuidesCta({ t }: GuidesCtaProps) {
  const g = t.home.guides;
  return (
    <section
      aria-labelledby="guides-cta-title"
      className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-16"
    >
      <div className="relative overflow-hidden rounded-card bg-pipal-800 px-6 py-10 text-stone-50 sm:px-10 sm:py-12">
        <ChautariMotif className="absolute -right-6 -bottom-8 size-56 text-pipal-700 sm:size-72" />
        <div className="relative max-w-xl">
          <h2 id="guides-cta-title" className="font-display text-3xl font-semibold text-stone-50">
            {g.title}
          </h2>
          <p className="mt-3 text-lg text-pipal-100">{g.body}</p>
          <ButtonLink
            href="/guides"
            variant="inverse"
            size="lg"
            className="mt-6 focus-visible:outline-marigold-400"
          >
            {g.cta}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
