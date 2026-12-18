import { getDictionary } from '@/i18n';

const t = getDictionary('en');

/** Same shape as the destinations list, so nothing jumps when results arrive. */
export default function Loading() {
  return (
    <div
      role="status"
      className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 motion-safe:animate-pulse"
    >
      <span className="sr-only">{t.loading.label}</span>
      <div aria-hidden="true">
        <div className="h-5 w-40 rounded-control bg-stone-100" />
        <div className="mt-4 h-10 w-80 max-w-full rounded-control bg-stone-200" />
        <div className="mt-3 h-6 w-full max-w-prose rounded-control bg-stone-100" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[18rem_1fr]">
          <div className="h-96 rounded-card bg-stone-100" />
          <div className="grid gap-6 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="aspect-4/5 rounded-card bg-stone-100" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
