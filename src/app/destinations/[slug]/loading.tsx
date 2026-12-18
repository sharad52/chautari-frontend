import { getDictionary } from '@/i18n';

const t = getDictionary('en');

/** Same shape as a destination page header and facts. */
export default function Loading() {
  return (
    <div
      role="status"
      className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 motion-safe:animate-pulse"
    >
      <span className="sr-only">{t.loading.label}</span>
      <div aria-hidden="true">
        <div className="h-5 w-64 rounded-control bg-stone-100" />
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <div>
            <div className="h-4 w-32 rounded-control bg-stone-100" />
            <div className="mt-3 h-12 w-3/4 rounded-control bg-stone-200" />
            <div className="mt-4 h-20 w-full rounded-control bg-stone-100" />
          </div>
          <div className="aspect-4/3 rounded-card bg-stone-100" />
        </div>
        <div className="mt-8 h-24 rounded-card bg-stone-100" />
      </div>
    </div>
  );
}
