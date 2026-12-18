import { SectionHeader } from '@/components/ui/SectionHeader';
import type { Dictionary } from '@/i18n';

export type HowItWorksProps = { t: Dictionary };

/** The booking flow as a connected timeline. An ordered list, so the numbers are real. */
export function HowItWorks({ t }: HowItWorksProps) {
  const s = t.home.steps;
  return (
    <section
      aria-labelledby="steps-title"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24"
    >
      <SectionHeader id="steps-title" eyebrow={s.eyebrow} title={s.title} />
      <ol className="relative mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
        {/* The trail line joining the steps on wide screens. */}
        <span
          aria-hidden="true"
          className="absolute top-6 right-[12%] left-[12%] hidden border-t-2 border-dashed border-stone-300 lg:block"
        />
        {s.items.map((step, i) => (
          <li key={step.title} className="relative flex flex-col lg:items-center lg:text-center">
            <span
              aria-hidden="true"
              className="relative flex size-12 items-center justify-center rounded-full bg-pipal-700 font-display text-xl font-semibold text-stone-50 shadow-soft ring-8 ring-stone-50"
            >
              {i + 1}
            </span>
            <h3 className="mt-5 font-display text-xl font-semibold">{step.title}</h3>
            <p className="mt-2 max-w-xs text-stone-700">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
