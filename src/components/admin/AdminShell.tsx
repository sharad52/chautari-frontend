'use client';

import { AppShell } from '@astryxdesign/core/AppShell';
import { SideNav, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import Link from 'next/link';
import { TopNav } from '@astryxdesign/core/TopNav';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { BrandMark } from '@/components/brand/BrandMark';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { AdminAccountMenu } from './AdminAccountMenu';
import { ADMIN_NAV, NAV_COOKIE, activeNavId, adminBreadcrumbs } from './adminNav';

function rememberCollapsed(isCollapsed: boolean) {
  document.cookie = `${NAV_COOKIE}=${isCollapsed ? 'collapsed' : 'open'}; Path=/admin; Max-Age=31536000; SameSite=Lax${
    location.protocol === 'https:' ? '; Secure' : ''
  }`;
}

export type AdminShellProps = {
  name: string;
  initials: string;
  isNavCollapsed: boolean;
  children: ReactNode;
};

/**
 * The frame of every signed-in admin page: sidebar (a drawer on phones), top
 * bar with breadcrumbs, View site and the account menu. AppShell renders the
 * skip link and the main landmark.
 */
export function AdminShell({ name, initials, isNavCollapsed, children }: AdminShellProps) {
  const t = getDictionary('en');
  const pathname = usePathname();
  const active = activeNavId(pathname);
  const crumbs = adminBreadcrumbs(pathname);
  const current = crumbs[crumbs.length - 1]?.label ?? t.admin.nav.items.dashboard;

  const sideNav = (
    <SideNav
      collapsible={{
        defaultIsCollapsed: isNavCollapsed,
        onCollapsedChange: rememberCollapsed,
        buttonLabel: t.admin.shell.collapse,
      }}
    >
      {ADMIN_NAV.map((group) => {
        const items = group.items.map((item) => (
          <SideNavItem
            key={item.id}
            label={item.label}
            href={item.href}
            icon={<Icon name={item.icon} className="size-5" />}
            isSelected={item.id === active}
          />
        ));
        return group.label ? (
          <SideNavSection key={group.id} title={group.label}>
            {items}
          </SideNavSection>
        ) : (
          <SideNavSection key={group.id} title={t.admin.nav.items.dashboard} isHeaderHidden>
            {items}
          </SideNavSection>
        );
      })}
    </SideNav>
  );

  const topNav = (
    <TopNav
      label={t.admin.nav.label}
      heading={
        <span className="flex min-w-0 items-center gap-3">
          <Link
            href="/admin"
            className="flex min-h-11 items-center gap-2.5 rounded-control font-semibold text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 md:w-56"
          >
            <BrandMark className="size-9 shrink-0 ring-1 ring-stone-300" />
            <span className="flex flex-col leading-tight max-md:sr-only">
              <span>{t.site.name}</span>
              <span className="text-sm font-normal text-stone-700">{t.admin.area}</span>
            </span>
          </Link>
          {/* Phones: the page's name instead of breadcrumbs (the h1 says it too). */}
          <span aria-hidden="true" className="truncate font-semibold text-stone-900 md:hidden">
            {current}
          </span>
        </span>
      }
      startContent={
        <Breadcrumbs label={t.admin.shell.breadcrumb} items={crumbs} className="max-md:hidden" />
      }
      endContent={
        <div className="flex items-center gap-2">
          <a
            href="/"
            target="_blank"
            rel="noopener"
            aria-label={t.admin.shell.viewSiteNewTab}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 font-semibold text-pipal-700 hover:bg-pipal-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 max-sm:hidden"
          >
            <span aria-hidden="true">{t.admin.shell.viewSite}</span>
            <Icon name="external" className="size-4" />
          </a>
          <AdminAccountMenu name={name} initials={initials} />
        </div>
      }
    />
  );

  return (
    <AppShell
      topNav={topNav}
      sideNav={sideNav}
      height="fill"
      variant="surface"
      mobileNav={{ breakpoint: 'md' }}
    >
      {children}
    </AppShell>
  );
}
