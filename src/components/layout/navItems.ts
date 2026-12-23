import type { IconName } from '@/components/ui/Icon';
import type { Dictionary } from '@/i18n';

export type NavItem = { href: string; label: string; description: string; icon: IconName };

/** The site's main sections, shared by the header, the mobile menu and the footer. */
export function getSectionItems(t: Dictionary): NavItem[] {
  const n = t.nav;
  return [
    { href: '/destinations', icon: 'mountain', ...n.destinations },
    { href: '/packages', icon: 'tag', ...n.packages },
    { href: '/when-to-go', icon: 'sun', ...n.whenToGo },
    { href: '/guides', icon: 'users', ...n.guides },
    { href: '/contact', icon: 'mail', ...n.contact },
  ];
}

export function getLookupItem(t: Dictionary): NavItem {
  return { href: '/account/bookings', icon: 'ticket', ...t.nav.findBooking };
}
