import { RichText } from '@/components/content/RichText';
import { Icon } from '@/components/ui/Icon';
import type { FaqDto } from '@/server/public/faqs';

/** Questions that open to their answers. Native details/summary: keyboard and no-JS friendly. */
export function FaqList({ faqs, className }: { faqs: FaqDto[]; className?: string }) {
  return (
    <ul
      className={`divide-y divide-stone-200 rounded-card border border-stone-200 bg-stone-25 ${className ?? ''}`}
    >
      {faqs.map((f) => (
        <li key={f.id}>
          <details className="group">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-4 px-4 py-4 font-semibold text-stone-900 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 sm:px-6 [&::-webkit-details-marker]:hidden">
              <span>{f.question}</span>
              <Icon
                name="chevronRight"
                className="mt-0.5 size-5 shrink-0 text-pipal-700 motion-safe:transition-transform group-open:rotate-90"
              />
            </summary>
            <RichText text={f.answer} className="max-w-prose px-4 pb-5 sm:px-6" />
          </details>
        </li>
      ))}
    </ul>
  );
}
