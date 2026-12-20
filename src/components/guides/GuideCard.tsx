import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { cardLinkStyles, linkCardStyles } from '@/components/ui/cardStyles';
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
    <article className={cn(linkCardStyles, 'flex h-full flex-col p-card', className)}>
      <div className="flex items-center gap-4">
        <GuideAvatar name={g.name} />
        <div className="min-w-0">
          <h3 className="font-display text-2xl leading-tight font-semibold">
            <Link href={`/guides/${g.slug}`} className={cardLinkStyles}>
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
        <div className="border-t border-stone-200 pt-4">
          <p className="sr-only">{l.languages}:</p>
          <ul className="flex flex-wrap items-center gap-2">
            <li aria-hidden="true">
              <Icon name="languages" className="size-5 text-pipal-700" />
            </li>
            {g.languages.map((code) => (
              <li key={code}>
                <Badge label={languageName(code)} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}
