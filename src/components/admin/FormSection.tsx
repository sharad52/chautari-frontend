import { useId, type ReactNode } from 'react';

export type FormSectionProps = {
  title: string;
  /** What these fields are for, in plain words. */
  description?: string;
  headingLevel?: 2 | 3;
  children: ReactNode;
};

/**
 * A group of related fields. Desktop: the explanation on the left, the fields
 * on the right. Phone: stacked. A labelled group, so the title names the
 * fields for screen readers, and a heading, so the form can be skimmed.
 */
export function FormSection({ title, description, headingLevel = 2, children }: FormSectionProps) {
  const id = useId();
  const Heading = `h${headingLevel}` as const;
  return (
    <section
      role="group"
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      className="grid gap-x-10 gap-y-4 border-t border-stone-200 py-8 first:border-t-0 first:pt-0 lg:grid-cols-3"
    >
      <div>
        <Heading id={`${id}-title`} className="font-display text-xl font-semibold text-stone-900">
          {title}
        </Heading>
        {description ? (
          <p id={`${id}-description`} className="mt-1 text-stone-700">
            {description}
          </p>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">{children}</div>
    </section>
  );
}
