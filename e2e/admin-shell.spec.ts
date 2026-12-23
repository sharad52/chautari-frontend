import { expect, test, type Page } from '@playwright/test';
import { ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

const SECTIONS = [
  ['Destinations', '/admin/destinations'],
  ['Routes', '/admin/routes'],
  ['Guides', '/admin/guides'],
  ['Packages', '/admin/packages'],
  ['Bookings', '/admin/bookings'],
  ['Payments', '/admin/payments'],
  ['Visitors', '/admin/visitors'],
  ['Homepage', '/admin/homepage'],
  ['Pages', '/admin/pages'],
  ['FAQs', '/admin/faqs'],
  ['Testimonials', '/admin/testimonials'],
  ['Media library', '/admin/media'],
  ['Site settings', '/admin/settings'],
  ['Audit log', '/admin/audit'],
  ['My security', '/admin/security'],
] as const;

test.beforeEach(async ({ page }, info) => {
  info.setTimeout(90_000);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
}

test('the dashboard: one main area, one skip link, quick-add, honest booking panels', async ({
  page,
}, info) => {
  await signInAsAdmin(page, ownerFor(5, info));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Namaste, Site owner');
  await expect(page.locator('main, [role=main]')).toHaveCount(1);
  await expect(page.getByRole('link', { name: /skip to/i })).toHaveCount(1);
  for (const name of ['New destination', 'New package', 'New guide', 'New page']) {
    await expect(page.getByRole('link', { name })).toBeVisible();
  }
  // Other specs book through the same mock backend: either state is right.
  await expect(page.getByRole('heading', { name: 'Needs your attention' })).toBeVisible();
  await expect(
    page
      .getByText('Nothing waits for you. New paid bookings will show here.')
      .or(
        page
          .getByRole('link', { name: /to confirm|cancellation request|waiting for payment/ })
          .first(),
      ),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recent bookings' })).toBeVisible();
  // Other specs share the mock backend and may leave drafts: either state is right.
  await expect(page.getByRole('heading', { name: 'Drafts not yet published' })).toBeVisible();
  await expect(
    page
      .getByText('No drafts. Everything you have written is published.')
      .or(page.getByRole('table', { name: 'Drafts not yet published' })),
  ).toBeVisible();
  await expectNoSidewaysScroll(page);

  // The admin HTML is never cached by the browser or shared caches.
  const response = await page.request.get('/admin');
  expect(response.headers()['cache-control']).toContain('no-store');
  expect(response.headers()['x-robots-tag']).toContain('noindex');
});

test('every menu item opens its page and is marked as the current one', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'The drawer is covered in its own test.');
  await signInAsAdmin(page, ownerFor(6, info));
  const nav = page
    .getByRole('navigation')
    .filter({ has: page.getByRole('link', { name: 'Destinations' }) });
  await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  for (const [name, href] of SECTIONS) {
    await nav.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expect(nav.getByRole('link', { name, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  }
  // Breadcrumbs: Dashboard › Section › New, with working links.
  await page.goto('/admin/destinations/new');
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumbs).toContainText('Dashboard');
  await expect(crumbs.getByText('New')).toHaveAttribute('aria-current', 'page');
  await crumbs.getByRole('link', { name: 'Destinations' }).click();
  await expect(page).toHaveURL(/\/admin\/destinations$/);
  // Only the menu's sections exist.
  expect((await page.goto('/admin/not-a-section'))?.status()).toBe(404);
});

test('the sidebar works with the keyboard, collapses, and stays collapsed', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'mobile', 'Phones use the drawer.');
  await signInAsAdmin(page, ownerFor(7, info));
  const guides = page.getByRole('link', { name: 'Guides', exact: true });
  await guides.focus();
  await expect(guides).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/admin\/guides$/);

  const collapse = page.getByRole('button', { name: /Collapse sidebar/ });
  await expect(collapse).toHaveAttribute('aria-expanded', 'true');
  await collapse.press('Enter');
  const expand = page.getByRole('button', { name: /Expand sidebar/ });
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  // Icons only, but each item still has its name.
  await expect(page.getByRole('link', { name: 'Packages', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /Expand sidebar/ })).toBeVisible();
  await page.getByRole('button', { name: /Expand sidebar/ }).click();
  await expect(page.getByRole('button', { name: /Collapse sidebar/ })).toBeVisible();
});

test('phones: the menu is a drawer that closes after choosing and with Escape', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'mobile', 'Only phones have the drawer.');
  await signInAsAdmin(page, ownerFor(8, info));
  await expect(page.getByRole('link', { name: 'Destinations', exact: true })).toBeHidden();
  const toggle = page.getByRole('button', { name: 'Open navigation' });
  await toggle.click();
  await page.getByRole('link', { name: 'FAQs', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/faqs$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('FAQs');
  await expect(page.getByRole('link', { name: 'Destinations', exact: true })).toBeHidden();

  await toggle.click();
  await expect(page.getByRole('link', { name: 'Destinations', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: 'Destinations', exact: true })).toBeHidden();
  await expect(toggle).toBeFocused();
  await expectNoSidewaysScroll(page);
});

test('View site opens a new tab, and the account menu logs out', async ({ page }, info) => {
  await signInAsAdmin(page, ownerFor(9, info));
  await page.getByRole('button', { name: 'Account menu for Site owner' }).click();
  const viewSite = page.getByRole('menuitem', { name: /View site/ });
  await expect(viewSite).toHaveAttribute('target', '_blank');
  await expect(page.getByRole('menuitem', { name: /My security/ })).toHaveAttribute(
    'href',
    '/admin/security',
  );
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/admin\/login\?reason=signed-out$/);
  await page.goto('/admin/faqs');
  await expect(page).toHaveURL(/\/admin\/login\?returnTo=%2Fadmin%2Ffaqs$/);
});

test('without an admin session nothing from the admin area is sent', async ({ page }) => {
  for (const path of ['/admin', '/admin/destinations', '/admin/settings']) {
    const response = await page.request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    expect(await response.text(), path).not.toContain('Namaste');
  }
});
