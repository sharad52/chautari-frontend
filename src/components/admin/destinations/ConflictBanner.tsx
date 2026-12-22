'use client';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';

export type ConflictBannerProps = {
  /** Labels of the fields the other person changed. */
  changed: string[];
  onKeepMine: () => void;
  onLoadTheirs: () => void;
};

/** Someone saved first. Nothing was lost; the owner chooses whose version wins. */
export function ConflictBanner({ changed, onKeepMine, onLoadTheirs }: ConflictBannerProps) {
  const c = getDictionary('en').admin.destinations.conflict;
  return (
    <section
      role="alert"
      aria-labelledby="conflict-title"
      className="rounded-card border-2 border-marigold-600 bg-marigold-100 p-5 text-stone-900"
    >
      <h2 id="conflict-title" className="flex items-center gap-2 text-lg font-semibold">
        <Icon name="info" className="size-5 shrink-0" />
        {c.title}
      </h2>
      <p className="mt-1">{c.body}</p>
      {changed.length > 0 ? (
        <p className="mt-2">
          <span className="font-semibold">{c.changed}</span> {[...new Set(changed)].join(', ')}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button label={c.keepMine} onClick={onKeepMine} aria-describedby="keep-mine-hint" />
        <Button variant="secondary" label={c.loadTheirs} onClick={onLoadTheirs} />
      </div>
      <p id="keep-mine-hint" className="mt-2 text-sm text-stone-700">
        {c.keepMineHint}
      </p>
    </section>
  );
}
