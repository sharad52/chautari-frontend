import type { Dictionary } from '@/i18n';

export type ValuePropsProps = { t: Dictionary };

const icons = [
  // price tag
  <path
    key="tag"
    d="M3 12.5V4a1 1 0 0 1 1-1h8.5l8.5 8.5-9.5 9.5L3 12.5ZM8 8h.01"
    strokeLinecap="round"
    strokeLinejoin="round"
  />,
  // route with stops
  <path
    key="route"
    d="M5 19a2 2 0 1 0 0-.01M19 5a2 2 0 1 0 0-.01M7 19h7a3.5 3.5 0 0 0 0-7h-4a3.5 3.5 0 0 1 0-7h7"
    strokeLinecap="round"
    strokeLinejoin="round"
  />,
  // person with walking stick
  <path
    key="guide"
    d="M12 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM9 22l1.5-7L8 12l2-4h4l2 4M14 22l-1-5M18 9v13"
    strokeLinecap="round"
    strokeLinejoin="round"
  />,
];

/** Three short reasons to use the site, each with a simple line icon. */
export function ValueProps({ t }: ValuePropsProps) {
  const v = t.home.values;
  return (
    <section aria-labelledby="values-title" className="border-b border-stone-200 bg-stone-100">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 id="values-title" className="sr-only">
          {v.title}
        </h2>
        <ul className="grid gap-8 md:grid-cols-3">
          {v.items.map((item, i) => (
            <li key={item.title} className="flex gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-pipal-100 text-pipal-700">
                <svg
                  viewBox="0 0 24 24"
                  className="size-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.75}
                  aria-hidden="true"
                  focusable="false"
                >
                  {icons[i]}
                </svg>
              </span>
              <div>
                <h3 className="font-display text-xl font-semibold">{item.title}</h3>
                <p className="mt-1 text-stone-700">{item.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
