import { PrayerFlags } from '@/components/brand/PrayerFlags';
import { Icon } from '@/components/ui/Icon';
import type { Dictionary } from '@/i18n';
import { Logo } from './Logo';
import { MobileNav } from './MobileNav';
import { getLookupItem, getSectionItems } from './navItems';
import { NavLink } from './NavLink';

export type HeaderProps = {
  t: Dictionary;
  /** id of the footer navigation, used as the no-JavaScript menu target. */
  footerNavId: string;
};

/** Sticky, 64px tall: sticky page content starts at top-16 or lower. */
export function Header({ t, footerNavId }: HeaderProps) {
  const sections = getSectionItems(t);
  const lookup = getLookupItem(t);
  return (
    <header className="sticky top-0 z-50 border-b border-stone-200 bg-stone-25/95 backdrop-blur-md">
      <PrayerFlags className="absolute inset-x-0 top-0" />
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 pt-1 sm:px-6">
        <Logo t={t} />

        <nav aria-label={t.nav.label} className="hidden self-stretch lg:block">
          <ul className="flex h-full items-center gap-1">
            {sections.map((item) => (
              <li key={item.href} className="h-full">
                <NavLink
                  href={item.href}
                  className="group relative inline-flex h-full items-center gap-2 px-3 font-semibold text-stone-700 after:absolute after:inset-x-3 after:bottom-0 after:h-0.75 after:origin-left after:scale-x-0 after:rounded-t-full after:bg-marigold-600 hover:text-pipal-800 hover:after:scale-x-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marigold-600 motion-safe:transition-colors motion-safe:after:transition-transform aria-[current=page]:text-pipal-800 aria-[current=page]:after:scale-x-100"
                >
                  <Icon
                    name={item.icon}
                    className="hidden size-4.5 text-stone-500 group-hover:text-pipal-700 group-aria-[current=page]:text-pipal-700 xl:block"
                  />
                  {item.label}
                </NavLink>
              </li>
            ))}
            <li className="ml-3">
              <NavLink
                href={lookup.href}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-pipal-700 px-5 font-semibold text-stone-50 shadow-soft hover:bg-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 motion-safe:transition-colors aria-[current=page]:bg-pipal-900"
              >
                <Icon name={lookup.icon} className="size-4.5" />
                {lookup.label}
              </NavLink>
            </li>
          </ul>
        </nav>

        <MobileNav
          items={[...sections, lookup]}
          fallbackHref={`#${footerNavId}`}
          labels={{
            menu: t.nav.menu,
            openMenu: t.nav.openMenu,
            closeMenu: t.nav.closeMenu,
            nav: t.nav.label,
          }}
        />
      </div>
    </header>
  );
}
