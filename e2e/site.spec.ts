import { expect, test } from '@playwright/test';

const pages = [
  '/',
  '/destinations',
  '/destinations/langtang-valley',
  '/packages/langtang-valley-trek',
  '/packages',
  '/when-to-go',
  '/guides',
  '/guides/dawa-t',
  '/contact',
];

// One test per page, so each page has its own time budget as the list grows.
test.describe('structure on every main page', () => {
  for (const path of pages) {
    test(`${path}: one h1, landmarks and a working skip link`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.getByRole('main')).toHaveCount(1);
      await expect(page.getByRole('contentinfo')).toHaveCount(1);
      await page.keyboard.press('Tab');
      await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
    });

    test(`${path}: no sideways scroll at 320px wide`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
    });
  }

  test('every page has its own title', async ({ request }) => {
    const titles = new Map<string, string>();
    for (const path of pages) {
      const html = await (await request.get(path)).text();
      const title = /<title>([^<]+)<\/title>/.exec(html)?.[1] ?? '';
      expect(title, `${path} has no title`).not.toBe('');
      expect(titles.get(title), `${path} repeats the title "${title}"`).toBeUndefined();
      titles.set(title, path);
    }
  });
});

test('the main menu reaches every section', async ({ page }) => {
  await page.goto('/');
  for (const [name, path] of [
    ['Destinations', '/destinations'],
    ['Packages', '/packages'],
    ['When to go', '/when-to-go'],
    ['Guides', '/guides'],
    ['Contact', '/contact'],
    // Signed out, My bookings asks to log in first.
    ['My bookings', '/login\\?returnTo=%2Faccount%2Fbookings'],
  ] as const) {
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
    expect(robots).toContain('Disallow: /booking/');
    expect(robots).toContain('Disallow: /account');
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
    await page.goto('/login');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    // The old lookup moved to the visitor's account.
    const lookup = await page.request.get('/bookings/lookup', { maxRedirects: 0 });
    expect(lookup.status()).toBe(308);
    expect(lookup.headers()['location']).toBe('/account/bookings');
    // The old browser-only booking address moved for good, keeping the chosen date.
    const old = await page.request.get('/packages/langtang-valley-trek/book', {
      maxRedirects: 0,
    });
    expect(old.status()).toBe(308);
    expect(old.headers()['location']).toBe('/booking/langtang-valley-trek');
    const res = await page.goto('/destinations/nowhere');
    expect(res?.status()).toBe(404);
    await expect(page).toHaveTitle(/Page not found/);
  });
});

test.describe('menu page videos', () => {
  for (const [path, title] of [
    ['/destinations', 'The Everest Base Camp trek, start to finish'],
    ['/packages', 'The Annapurna Base Camp trek in 4K'],
    ['/when-to-go', 'Trekking to Annapurna Base Camp'],
    ['/guides', 'Five days on the Langtang trek'],
    ['/contact', 'The Langtang valley trek'],
  ] as const) {
    test(`${path}: the Watch button plays the video in a pop-up`, async ({ page }) => {
      await page.goto(path);
      const watch = page.getByRole('link', { name: `Watch the video ${title}` });
      await expect(watch).toHaveAttribute('href', /^https:\/\/www\.youtube\.com\/watch\?v=/);
      // Nothing comes from YouTube until the visitor asks for it.
      await expect(page.locator('iframe')).toHaveCount(0);

      await watch.click();
      const dialog = page.getByRole('dialog', { name: title });
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('iframe')).toHaveAttribute(
        'src',
        /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}\?autoplay=1/,
      );
      await expect(page).toHaveURL(new RegExp(`${path}$`));

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(page.locator('iframe')).toHaveCount(0);
    });
  }
});
