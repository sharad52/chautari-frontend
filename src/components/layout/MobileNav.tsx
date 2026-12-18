'use client';

import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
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
    'inline-flex min-h-11 items-center rounded-control px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 hover:text-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

  if (!hydrated) {
    return (
      <a href={fallbackHref} className={`${linkClass} md:hidden`}>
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
    <div className="md:hidden" onKeyDown={onKeyDown}>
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
        <span aria-hidden="true">{labels.menu}</span>
      </button>
      <nav
        id={panelId}
        aria-label={labels.nav}
        hidden={!open}
        className="absolute inset-x-0 top-full z-40 border-b border-stone-200 bg-stone-50 shadow-md"
      >
        <ul className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3 sm:px-6">
          {items.map((item) => (
            <li key={item.href}>
              <NavLink
                href={item.href}
                onClick={() => close(false)}
                className={`${linkClass} w-full text-base aria-[current=page]:text-pipal-700 aria-[current=page]:underline aria-[current=page]:underline-offset-4`}
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
