import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { languageName } from '@/lib/format';
import type { Guide } from '@/types/domain';
import { GuideAvatar } from './GuideAvatar';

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
        'group relative flex h-full flex-col rounded-card border border-stone-200 bg-stone-25 p-5 shadow-soft sm:p-6',
        'motion-safe:transition-[box-shadow,transform] motion-safe:duration-300 hover:shadow-lift motion-safe:hover:-translate-y-0.5',
        'has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-marigold-600',
        className,
      )}
    >
      <div className="flex items-center gap-4">
        <GuideAvatar name={g.name} />
        <div className="min-w-0">
          <h3 className="font-display text-xl font-semibold">
            <Link
              href={`/guides/${g.slug}`}
              className="after:absolute after:inset-0 group-hover:text-pipal-700 focus-visible:outline-none"
            >
              {g.name}
            </Link>
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-stone-700">
            {l.experience(g.yearsExperience)}
            {g.isSample ? <SampleDataBadge label={t.badges.sampleData} /> : null}
          </p>
        </div>
      </div>
      <p className="mt-4 text-stone-700">{g.bio}</p>
      <div className="mt-auto pt-5">
        <p className="sr-only">{l.languages}:</p>
        <ul className="flex flex-wrap items-center gap-2">
          <li aria-hidden="true">
            <Icon name="languages" className="size-5 text-pipal-700" />
          </li>
          {g.languages.map((code) => (
            <li
              key={code}
              className="rounded-full border border-stone-200 bg-stone-50 px-3 py-0.5 text-sm font-semibold text-stone-900"
            >
              {languageName(code)}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
