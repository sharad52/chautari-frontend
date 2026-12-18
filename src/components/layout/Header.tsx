import { Icon } from '@/components/ui/Icon';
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

const pill =
  'inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

export function Header({ t, footerNavId }: HeaderProps) {
  const items = getNavItems(t);
  const [lookup, ...sections] = [
    items.find((i) => i.href === '/bookings/lookup')!,
    ...items.filter((i) => i.href !== '/bookings/lookup'),
  ];
  return (
    <header className="sticky top-0 z-50 border-b border-stone-200 bg-stone-50/90 backdrop-blur-md supports-[backdrop-filter]:bg-stone-50/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        <Logo name={t.site.name} homeLabel={t.a11y.homeLink} />

        <nav aria-label={t.nav.label} className="hidden md:block">
          <ul className="flex items-center gap-1">
            {sections.map((item) => (
              <li key={item.href}>
                <NavLink
                  href={item.href}
                  className={`${pill} text-stone-700 hover:bg-stone-100 hover:text-pipal-800 aria-[current=page]:bg-pipal-100 aria-[current=page]:text-pipal-800`}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
            <li className="ml-2">
              <NavLink
                href={lookup.href}
                className={`${pill} border border-stone-300 bg-stone-25 text-pipal-800 hover:border-pipal-700 hover:bg-pipal-100 aria-[current=page]:border-pipal-700 aria-[current=page]:bg-pipal-100`}
              >
                <Icon name="ticket" className="size-4" />
                {lookup.label}
              </NavLink>
            </li>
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
