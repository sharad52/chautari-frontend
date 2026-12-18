import Link from 'next/link';
import { ChautariMotif } from '@/components/ui/ChautariMotif';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { languageName } from '@/lib/format';
import type { Guide } from '@/types/domain';

export type GuideCardProps = {
  guide: Guide;
  t: Dictionary;
  className?: string;
};

/** A guide's name, experience, languages and short bio. No ratings or reviews. */
export function GuideCard({ guide: g, t, className }: GuideCardProps) {
  const l = t.destination.guides;
  return (
    <article
      className={cn(
        'relative flex h-full gap-4 rounded-card border border-stone-200 bg-stone-100 p-4 sm:p-5',
        'hover:border-pipal-600 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-marigold-600',
        className,
      )}
    >
      <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-pipal-100 text-pipal-700">
        <ChautariMotif className="size-8" />
      </span>
      <div className="min-w-0">
        <h3 className="font-display text-xl font-semibold">
          <Link
            href={`/guides/${g.slug}`}
            className="after:absolute after:inset-0 hover:text-pipal-700 focus-visible:outline-none"
          >
            {g.name}
          </Link>
        </h3>
        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-stone-700">
          {l.experience(g.yearsExperience)}
          {g.isSample ? <SampleDataBadge label={t.badges.sampleData} /> : null}
        </p>
        <p className="mt-2 text-sm">
          <span className="font-semibold">{l.languages}:</span>{' '}
          {g.languages.map(languageName).join(', ')}
        </p>
        <p className="mt-2 text-stone-700">{g.bio}</p>
      </div>
    </article>
  );
}
