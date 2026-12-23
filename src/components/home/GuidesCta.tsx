import { GuideCard, type GuideCardData } from '@/components/guides/GuideCard';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { swipeItemStyles, swipeRowStyles } from '@/components/ui/cardStyles';
import { Icon } from '@/components/ui/Icon';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';

export type GuidesCtaProps = {
  t: Dictionary;
  id: string;
  title: string;
  body: string;
  points: string[];
  ctaLabel: string;
  guides: GuideCardData[];
};

/** A deep green band with a few guides and the way to all of them. */
export function GuidesCta({ t, id, title, body, points, ctaLabel, guides }: GuidesCtaProps) {
  return (
    <section
      id={id}
      aria-labelledby="guides-cta-title"
      className="-scroll-mt-4 bg-pipal-900 py-12 text-stone-50 sm:py-section lg:py-section-lg"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeader id="guides-cta-title" title={title} lead={body} inverse />
        <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
          {points.map((p) => (
            <li key={p} className="flex items-center gap-2">
              <Icon name="check" className="size-5 text-marigold-400" />
              {p}
            </li>
          ))}
        </ul>
        <ul className={cn(swipeRowStyles, 'mt-6 sm:mt-8 lg:grid-cols-3')}>
          {guides.map((guide) => (
            // Two columns on tablets: two guides, so none sits alone on a row.
            <li
              key={guide.slug}
              className={cn(swipeItemStyles, 'text-stone-900 sm:max-lg:nth-3:hidden')}
            >
              <GuideCard guide={guide} t={t} />
            </li>
          ))}
        </ul>
        <ButtonLink
          href="/guides"
          variant="highlight"
          label={ctaLabel}
          className="mt-3 focus-visible:outline-marigold-400 sm:mt-8"
        />
      </div>
    </section>
  );
}
