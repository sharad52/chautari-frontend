import { expect, test } from '@playwright/test';

const pages = [
  '/',
  '/destinations',
  '/destinations/langtang-valley',
  '/packages/langtang-valley-trek',
  '/packages/langtang-valley-trek/book',
  '/packages',
  '/when-to-go',
  '/guides',
  '/guides/dawa-t',
  '/bookings/lookup',
];

test.describe('structure on every main page', () => {
  test('one h1, a unique title, landmarks and a working skip link', async ({ page }) => {
    const titles = new Set<string>();
    for (const path of pages) {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('h1'), path).toHaveCount(1);
      await expect(page.getByRole('main')).toHaveCount(1);
      await expect(page.getByRole('contentinfo')).toHaveCount(1);
      const title = await page.title();
      expect(titles.has(title), `${path} repeats the title "${title}"`).toBe(false);
      titles.add(title);

      await page.keyboard.press('Tab');
      await expect(page.getByRole('link', { name: 'Skip to main content' }), path).toBeFocused();
    }
  });

  test('no sideways scroll at 320px wide', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    for (const path of pages) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${path} scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
    }
  });
});

test('the main menu reaches every section', async ({ page }) => {
  for (const [name, path] of [
    ['Destinations', '/destinations'],
    ['Packages', '/packages'],
    ['When to go', '/when-to-go'],
    ['Guides', '/guides'],
    ['Find my booking', '/bookings/lookup'],
  ] as const) {
    await page.goto('/');
    if ((page.viewportSize()?.width ?? 0) < 1024) {
      await page.getByRole('button', { name: 'Open menu' }).click();
    }
    const menu = page.getByRole('navigation', { name: 'Main' });
    await menu.getByRole('link', { name: new RegExp(`^${name}`) }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

test.describe('search metadata', () => {
  test('robots.txt and sitemap.xml list public pages only', async ({ request }) => {
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toContain('Disallow: /packages/*/book');
    expect(robots).toMatch(/Sitemap: http.*\/sitemap\.xml/);

    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(sitemap).toContain('/destinations/langtang-valley</loc>');
    expect(sitemap).toContain('/packages/langtang-valley-trek</loc>');
    expect(sitemap).toContain('/guides/dawa-t</loc>');
    expect(sitemap).not.toContain('/book<');
    expect(sitemap).not.toContain('/bookings');
  });

  test('pages have descriptions, canonicals and share images', async ({ page, request }) => {
    await page.goto('/destinations/langtang-valley');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/destinations\/langtang-valley$/,
    );
    await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute(
      'content',
      /.+/,
    );

    await page.goto('/');
    const og = await page.locator('meta[property="og:image"]').first().getAttribute('content');
    const res = await request.get(new URL(og ?? '').pathname);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('image/png');
  });

  test('booking pages are noindex; a missing page says so in its title', async ({ page }) => {
    for (const path of ['/packages/langtang-valley-trek/book', '/bookings/lookup']) {
      await page.goto(path);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    }
    const res = await page.goto('/destinations/nowhere');
    expect(res?.status()).toBe(404);
    await expect(page).toHaveTitle(/Page not found/);
  });
});
