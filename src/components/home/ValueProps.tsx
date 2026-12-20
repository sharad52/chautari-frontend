import { Icon, type IconName } from '@/components/ui/Icon';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { Dictionary } from '@/i18n';

export type ValuePropsProps = { t: Dictionary };

const icons: IconName[] = ['tag', 'route', 'users'];

/** Three short reasons to use the site. */
export function ValueProps({ t }: ValuePropsProps) {
  const v = t.home.values;
  return (
    <section
      aria-labelledby="values-title"
      className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-section lg:py-section-lg"
    >
      <SectionHeader id="values-title" title={v.title} />
      <ul className="mt-6 grid gap-6 sm:mt-8 md:grid-cols-3 md:gap-8">
        {v.items.map((item, i) => (
          <li key={item.title} className="flex gap-4 border-t border-stone-300 pt-5 md:block">
            <Icon name={icons[i] ?? 'check'} className="size-7 text-pipal-700" />
            <div className="md:mt-3">
              <h3 className="font-display text-xl font-semibold">{item.title}</h3>
              <p className="mt-1 text-stone-700">{item.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
