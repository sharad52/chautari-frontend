import type { ReactNode } from 'react';

export type AdminPageHeaderProps = {
  title: string;
  /** One line on what this screen is for. */
  description?: string;
  /** At most one primary action (a ButtonLink or Button), then any secondary ones. */
  actions?: ReactNode;
};

/** The top of every admin screen: the page's only h1, a short explanation, its actions. */
export function AdminPageHeader({ title, description, actions }: AdminPageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-prose">
        <h1 className="font-display text-3xl font-semibold text-stone-900 sm:text-4xl">{title}</h1>
        {description ? <p className="mt-2 text-lg text-stone-700">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </header>
  );
}
