import { useId, type ReactNode } from 'react';

/** A titled box on the dashboard. Its heading names the region. */
export function DashboardPanel({
  title,
  lead,
  children,
  className,
}: {
  title: string;
  lead?: string;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={`rounded-card border border-stone-200 bg-stone-25 p-4 shadow-soft sm:p-6 ${className ?? ''}`}
    >
      <h2 id={id} className="font-display text-xl font-semibold text-stone-900">
        {title}
      </h2>
      {lead ? <p className="mt-1 text-stone-700">{lead}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}
