import { Icon, type IconName } from '@/components/ui/Icon';
import type { Dictionary } from '@/i18n';

export type ValuePropsProps = { t: Dictionary };

const icons: IconName[] = ['tag', 'route', 'users'];

/** Three short reasons to use the site, on a panel that overlaps the hero. */
export function ValueProps({ t }: ValuePropsProps) {
  const v = t.home.values;
  return (
    <section
      aria-labelledby="values-title"
      className="relative z-10 mx-auto -mt-12 max-w-6xl px-4 sm:px-6"
    >
      <h2 id="values-title" className="sr-only">
        {v.title}
      </h2>
      <ul className="grid divide-y divide-stone-200 rounded-panel border border-stone-200 bg-stone-25 shadow-lift md:grid-cols-3 md:divide-x md:divide-y-0">
        {v.items.map((item, i) => (
          <li key={item.title} className="flex gap-4 p-6 sm:p-8">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-pipal-100 text-pipal-700">
              <Icon name={icons[i] ?? 'check'} className="size-6" />
            </span>
            <div>
              <h3 className="font-display text-xl font-semibold">{item.title}</h3>
              <p className="mt-1.5 text-stone-700">{item.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
