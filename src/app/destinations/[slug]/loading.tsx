import { getDictionary } from '@/i18n';

const t = getDictionary('en');

/** Same shape as the destination page's photo, title, facts and first section. */
export default function Loading() {
  return (
    <div role="status">
      <span className="sr-only">{t.loading.label}</span>
      <div aria-hidden="true" className="motion-safe:animate-pulse">
        <div className="flex flex-col bg-pipal-900 md:min-h-128">
          <div className="h-13 md:hidden" />
          <div className="aspect-2/1 bg-pipal-800 md:hidden" />
          <div className="mx-auto mt-auto w-full max-w-6xl px-4 pt-4 pb-5 sm:px-6 md:pb-24">
            <div className="h-5 w-32 rounded-control bg-pipal-800" />
            <div className="mt-4 h-10 w-3/4 max-w-md rounded-control bg-pipal-800 sm:h-14" />
            <div className="mt-4 h-14 max-w-md rounded-control bg-pipal-800" />
          </div>
        </div>
        <div className="h-13 border-b border-stone-200 md:hidden" />
        <div className="relative mx-auto mt-6 max-w-6xl px-4 sm:px-6 md:-mt-12">
          <div className="h-56 rounded-card border border-stone-200 bg-stone-25 sm:h-40 lg:h-24" />
        </div>
        <div className="mt-6 hidden h-13 border-y border-stone-200 md:block" />
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="h-9 w-40 rounded-control bg-stone-200" />
          <div className="mt-4 h-40 max-w-prose rounded-control bg-stone-100" />
        </div>
      </div>
    </div>
  );
}
