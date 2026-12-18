import type { Dictionary } from '@/i18n';

export type NavItem = { href: string; label: string };

/** The site's main sections, shared by the header and the footer. */
export function getNavItems(t: Dictionary): NavItem[] {
  return [
    { href: '/destinations', label: t.nav.destinations },
    { href: '/guides', label: t.nav.guides },
    { href: '/bookings/lookup', label: t.nav.findBooking },
  ];
}
