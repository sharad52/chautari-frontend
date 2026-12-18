import type { Dictionary } from '@/i18n';
import { Logo } from './Logo';
import { MobileNav } from './MobileNav';
import { NavLink } from './NavLink';
import { getNavItems } from './navItems';

export type HeaderProps = {
  t: Dictionary;
  /** id of the footer navigation, used as the no-JavaScript menu target. */
  footerNavId: string;
};

export function Header({ t, footerNavId }: HeaderProps) {
  const items = getNavItems(t);
  return (
    <header className="relative border-b border-stone-200 bg-stone-50">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Logo name={t.site.name} homeLabel={t.a11y.homeLink} />

        <nav aria-label={t.nav.label} className="hidden md:block">
          <ul className="flex items-center gap-1">
            {items.map((item) => (
              <li key={item.href}>
                <NavLink
                  href={item.href}
                  className="inline-flex min-h-11 items-center rounded-control px-3 py-2 font-semibold text-stone-700 hover:bg-stone-100 hover:text-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 aria-[current=page]:text-pipal-700 aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8"
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <MobileNav
          items={items}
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
