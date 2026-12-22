import { getDictionary } from '@/i18n';

const t = getDictionary('en');

export default function Loading() {
  return (
    <div
      role="status"
      className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 motion-safe:animate-pulse"
    >
      <span className="sr-only">{t.loading.label}</span>
      <div aria-hidden="true">
        <div className="h-5 w-56 rounded-control bg-stone-100" />
        <div className="mt-6 flex gap-6">
          <div className="size-24 rounded-full bg-stone-100" />
          <div className="flex-1">
            <div className="h-10 w-1/2 rounded-control bg-stone-200" />
            <div className="mt-4 h-5 w-3/4 rounded-control bg-stone-100" />
          </div>
        </div>
        <div className="mt-8 h-24 rounded-card bg-stone-100" />
      </div>
    </div>
  );
}
