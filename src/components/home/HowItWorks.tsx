import { SectionHeader } from '@/components/ui/SectionHeader';

export type HowItWorksProps = {
  id: string;
  title: string;
  steps: Array<{ title: string; body: string }>;
};

/** The booking flow as a connected timeline. An ordered list, so the numbers are real. */
export function HowItWorks({ id, title, steps }: HowItWorksProps) {
  return (
    <section
      id={id}
      aria-labelledby="steps-title"
      className="mx-auto max-w-6xl -scroll-mt-4 px-4 py-12 sm:px-6 sm:py-section lg:py-section-lg"
    >
      <SectionHeader id="steps-title" title={title} />
      <ol className="relative mt-6 grid gap-6 sm:mt-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
        {/* The trail line joining the steps on wide screens. */}
        <span
          aria-hidden="true"
          className="absolute top-6 right-1/4 left-6 hidden border-t-2 border-dashed border-stone-300 lg:block"
        />
        {steps.map((step, i) => (
          <li key={step.title} className="relative flex gap-4 lg:flex-col">
            <span
              aria-hidden="true"
              className="flex size-12 shrink-0 items-center justify-center rounded-full bg-pipal-100 font-display text-xl font-semibold text-pipal-800 ring-8 ring-stone-50"
            >
              {i + 1}
            </span>
            <div>
              <h3 className="font-display text-xl font-semibold">{step.title}</h3>
              <p className="mt-1 max-w-xs text-stone-700">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
