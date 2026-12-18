import { getDictionary } from '@/i18n';

const t = getDictionary('en');

/** Generic page skeleton. Routes with their own layout add a loading.tsx of the same shape. */
export default function Loading() {
  return (
    <div
      role="status"
      className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 motion-safe:animate-pulse"
    >
      <span className="sr-only">{t.loading.label}</span>
      <div aria-hidden="true">
        <div className="h-10 w-2/3 max-w-md rounded-control bg-stone-200" />
        <div className="mt-4 h-5 w-full max-w-prose rounded-control bg-stone-100" />
        <div className="mt-2 h-5 w-5/6 max-w-prose rounded-control bg-stone-100" />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="aspect-4/3 rounded-card bg-stone-100" />
          ))}
        </div>
      </div>
    </div>
  );
}
