import { SectionHeader } from '@/components/ui/SectionHeader';
import type { Dictionary } from '@/i18n';

export type HowItWorksProps = { t: Dictionary };

/** The booking flow in four numbered steps. An ordered list, so the numbers are real. */
export function HowItWorks({ t }: HowItWorksProps) {
  const s = t.home.steps;
  return (
    <section
      aria-labelledby="steps-title"
      className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
    >
      <SectionHeader id="steps-title" title={s.title} />
      <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {s.items.map((step, i) => (
          <li key={step.title} className="relative">
            <span
              aria-hidden="true"
              className="flex size-10 items-center justify-center rounded-full bg-marigold-100 font-display text-lg font-semibold text-stone-900 ring-1 ring-marigold-400"
            >
              {i + 1}
            </span>
            <h3 className="mt-3 font-display text-xl font-semibold">{step.title}</h3>
            <p className="mt-1 text-stone-700">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
