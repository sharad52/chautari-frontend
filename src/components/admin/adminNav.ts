import type { BreadcrumbItem } from '@/components/layout/Breadcrumbs';
import type { IconName } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';

const t = getDictionary('en').admin.nav;

/**
 * Remembers whether the sidebar is collapsed, so the server renders it that
 * way. A display choice only: never used for access. Lives here, not in the
 * client component, so server code reads the string itself.
 */
export const NAV_COOKIE = 'hst_admin_nav';

export type AdminNavId = keyof typeof t.items;
export type AdminNavItem = { id: AdminNavId; href: string; icon: IconName; label: string };
export type AdminNavGroup = {
  id: 'main' | keyof typeof t.groups;
  label?: string;
  items: AdminNavItem[];
};

const item = (id: AdminNavId, icon: IconName, path: string = id): AdminNavItem => ({
  id,
  icon,
  href: path === '' ? '/admin' : `/admin/${path}`,
  label: t.items[id],
});

/** The admin menu. The sidebar, breadcrumbs and placeholder pages all read it. */
export const ADMIN_NAV: AdminNavGroup[] = [
  { id: 'main', items: [item('dashboard', 'grid', '')] },
  {
    id: 'trekking',
    label: t.groups.trekking,
    items: [
      item('destinations', 'pin'),
      item('routes', 'route'),
      item('guides', 'users'),
      item('packages', 'tag'),
    ],
  },
  {
    id: 'sales',
    label: t.groups.sales,
    items: [item('bookings', 'book'), item('payments', 'card'), item('visitors', 'user')],
  },
  {
    id: 'website',
    label: t.groups.website,
    items: [
      item('homepage', 'home'),
      item('videos', 'play'),
      item('pages', 'file'),
      item('faqs', 'help'),
      item('testimonials', 'quote'),
      item('media', 'image'),
    ],
  },
  {
    id: 'system',
    label: t.groups.system,
    items: [item('settings', 'settings'), item('audit', 'list'), item('security', 'lock')],
  },
];

const ALL = ADMIN_NAV.flatMap((g) => g.items);

/** A section of the admin area by its path segment (`faqs`), not the dashboard. */
export function navItem(segment: string): AdminNavItem | undefined {
  return ALL.find((i) => i.id !== 'dashboard' && i.href === `/admin/${segment}`);
}

function segments(pathname: string): string[] {
  return pathname.replace(/\/+$/, '').split('/').filter(Boolean).slice(1);
}

/** The menu item for a path, including its sub-pages, or null outside the menu. */
export function activeNavId(pathname: string): AdminNavId | null {
  if (!pathname.startsWith('/admin')) return null;
  const [first] = segments(pathname);
  if (first === undefined) return pathname.replace(/\/+$/, '') === '/admin' ? 'dashboard' : null;
  return navItem(first)?.id ?? null;
}

/** Dashboard › Section › New or Details. The last crumb is the current page. */
export function adminBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const dashboard = { label: t.items.dashboard, href: '/admin' };
  const [first, second] = segments(pathname);
  if (first === undefined) return [{ label: t.items.dashboard }];
  const section = navItem(first);
  if (!section) return [dashboard];
  if (second === undefined) return [dashboard, { label: section.label }];
  return [
    dashboard,
    { label: section.label, href: section.href },
    { label: second === 'new' ? t.newItem : t.details },
  ];
}
