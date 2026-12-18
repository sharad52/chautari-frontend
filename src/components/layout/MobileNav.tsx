'use client';

import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { Icon } from '@/components/ui/Icon';
import { NavLink } from './NavLink';
import type { NavItem } from './navItems';

export type MobileNavProps = {
  items: NavItem[];
  labels: { menu: string; openMenu: string; closeMenu: string; nav: string };
  /** Where the menu link points before JavaScript runs: the footer's copy of the nav. */
  fallbackHref: string;
};

const noopSubscribe = () => () => {};

/**
 * Menu toggle for small screens. Before hydration (or with JavaScript off) it is a
 * plain link to the footer navigation, so the site stays usable everywhere.
 */
export function MobileNav({ items, labels, fallbackHref }: MobileNavProps) {
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const linkClass =
    'inline-flex min-h-11 items-center rounded-full px-3 py-2 text-sm sm:px-4 font-semibold text-stone-700 hover:bg-stone-100 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

  if (!hydrated) {
    return (
      <a href={fallbackHref} className={`${linkClass} lg:hidden`}>
        {labels.menu}
      </a>
    );
  }

  function close(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) toggleRef.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      close(true);
    }
  }

  return (
    <div className="lg:hidden" onKeyDown={onKeyDown}>
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? labels.closeMenu : labels.openMenu}
        onClick={() => setOpen((o) => !o)}
        className={`${linkClass} gap-2`}
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          aria-hidden="true"
          focusable="false"
        >
          {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
        <span aria-hidden="true" className="max-sm:hidden">
          {labels.menu}
        </span>
      </button>
      <nav
        id={panelId}
        aria-label={labels.nav}
        hidden={!open}
        className="absolute inset-x-0 top-full z-40 border-b border-stone-200 bg-stone-25 shadow-lift"
      >
        <ul className="mx-auto grid max-h-[calc(100dvh-4rem)] max-w-6xl gap-1 overflow-y-auto px-4 py-4 sm:grid-cols-2 sm:px-6">
          {items.map((item) => (
            <li key={item.href}>
              <NavLink
                href={item.href}
                onClick={() => close(false)}
                className="group flex min-h-14 items-center gap-4 rounded-card p-3 hover:bg-stone-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marigold-600 aria-[current=page]:bg-pipal-100"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-pipal-100 text-pipal-700 group-aria-[current=page]:bg-stone-25">
                  <Icon name={item.icon} className="size-5" />
                </span>
                <span>
                  <span className="block font-semibold text-stone-900">{item.label}</span>
                  <span className="block text-sm text-stone-700">{item.description}</span>
                </span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
