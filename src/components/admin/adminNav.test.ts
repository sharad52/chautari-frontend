import { describe, expect, it } from 'vitest';
import { adminBreadcrumbs, ADMIN_NAV, activeNavId, navItem } from './adminNav';

describe('admin nav', () => {
  it('has the dashboard, then the four groups in order', () => {
    expect(ADMIN_NAV.map((g) => g.id)).toEqual(['main', 'trekking', 'sales', 'website', 'system']);
    expect(ADMIN_NAV.map((g) => g.items.map((i) => i.id))).toEqual([
      ['dashboard'],
      ['destinations', 'routes', 'guides', 'packages'],
      ['bookings', 'payments', 'visitors'],
      ['homepage', 'videos', 'pages', 'faqs', 'testimonials', 'media'],
      ['settings', 'audit', 'security'],
    ]);
  });

  it('marks the item for a page and its sub-pages, and only the dashboard for /admin', () => {
    expect(activeNavId('/admin')).toBe('dashboard');
    expect(activeNavId('/admin/destinations')).toBe('destinations');
    expect(activeNavId('/admin/destinations/new')).toBe('destinations');
    expect(activeNavId('/admin/destinations-old')).toBeNull();
    expect(activeNavId('/admin/login')).toBeNull();
  });

  it('finds an item by its first path segment', () => {
    expect(navItem('faqs')?.href).toBe('/admin/faqs');
    expect(navItem('dashboard')).toBeUndefined();
    expect(navItem('login')).toBeUndefined();
  });

  it('builds breadcrumbs from the path, with the current page last and unlinked', () => {
    expect(adminBreadcrumbs('/admin')).toEqual([{ label: 'Dashboard' }]);
    expect(adminBreadcrumbs('/admin/destinations')).toEqual([
      { label: 'Dashboard', href: '/admin' },
      { label: 'Destinations' },
    ]);
    expect(adminBreadcrumbs('/admin/destinations/new')).toEqual([
      { label: 'Dashboard', href: '/admin' },
      { label: 'Destinations', href: '/admin/destinations' },
      { label: 'New' },
    ]);
    expect(adminBreadcrumbs('/admin/destinations/0b6e')).toEqual([
      { label: 'Dashboard', href: '/admin' },
      { label: 'Destinations', href: '/admin/destinations' },
      { label: 'Details' },
    ]);
    expect(adminBreadcrumbs('/admin/unknown')).toEqual([{ label: 'Dashboard', href: '/admin' }]);
  });
});
