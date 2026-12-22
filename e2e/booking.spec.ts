import { expect, test } from '@playwright/test';

test.describe('browse, book and look up', () => {
  test('books an open departure and finds the booking again', async ({ page }) => {
    // Destination → package
    await page.goto('/destinations/langtang-valley');
    await expect(page.getByRole('heading', { level: 1, name: 'Langtang Valley' })).toBeVisible();
    // The card's title is its link; "See package" is decoration.
    await page.getByRole('link', { name: 'Langtang Valley and Kyanjin Ri' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Langtang Valley and Kyanjin Ri' }),
    ).toBeVisible();

    // Package → booking
    await page.getByRole('link', { name: 'Book a departure' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Book a departure' })).toBeVisible();
    await expect(page.getByText(/demo mode: bookings stay in this browser/i)).toBeVisible();

    // Step 1: continuing without a date shows an error, then pick the first open date.
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Choose a departure date.')).toBeVisible();
    const open = page.getByRole('radio', { disabled: false });
    await open.first().check();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Step 2: three people; total is worked out (NPR 62,000 × 3).
    await expect(page.getByRole('heading', { name: 'How many people' })).toBeFocused();
    await page.getByRole('button', { name: 'One more person' }).click();
    await page.getByRole('button', { name: 'One more person' }).click();
    await expect(page.getByLabel('Number of people')).toHaveValue('3');
    // The total shows in the step and in the trip summary beside it.
    await expect(page.locator('form').getByText('NPR 186,000')).toBeVisible();
    await expect(
      page.getByRole('complementary', { name: 'Your trip' }).getByText('NPR 186,000'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Step 3: empty form shows an error summary; then fill it in.
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('link', { name: 'Enter your full name.' })).toBeVisible();
    await page.getByLabel(/full name/i).fill('Asha Trekker');
    await page.getByLabel(/^email/i).fill('asha@example.com');
    await page.getByLabel(/phone/i).fill('+44 7700 900123');
    await page.getByLabel(/nationality/i).fill('British');
    await page.getByRole('button', { name: 'Continue' }).click();

    // Step 4: review and confirm.
    await expect(page.getByRole('heading', { name: 'Check and confirm' })).toBeVisible();
    await expect(page.getByText('Asha Trekker')).toBeVisible();
    await page.getByRole('button', { name: 'Confirm demo booking' }).click();

    // Confirmation
    await expect(page.getByRole('heading', { name: 'Booking received' })).toBeFocused();
    await expect(page.getByText('Demo booking, not sent to any agency.')).toBeVisible();
    const number = (await page.locator('[data-booking-number]').textContent())?.trim() ?? '';
    expect(number).toMatch(/^CH-[A-HJ-NP-Z2-9]{6}$/);

    // Lookup: the number is carried over, the email is typed (never in the URL).
    await page.getByRole('link', { name: 'Look up this booking' }).click();
    await expect(page).toHaveURL(new RegExp(`/bookings/lookup\\?number=${number}$`));
    await expect(page.getByLabel('Booking number')).toHaveValue(number);
    await page.getByLabel('Email').fill('ASHA@example.com');
    await page.getByRole('button', { name: 'Find booking' }).click();
    await expect(page.getByRole('heading', { name: `Your booking: ${number}` })).toBeVisible();
    await expect(page.getByText('Langtang Valley and Kyanjin Ri')).toBeVisible();
    expect(page.url()).not.toContain('example.com');

    // A wrong email finds nothing.
    await page.getByLabel('Email').fill('someone@example.com');
    await page.getByRole('button', { name: 'Find booking' }).click();
    await expect(page.getByText(/no booking matches that number and email/i)).toBeVisible();
  });

  test('past, sold-out and cancelled dates are shown but cannot be chosen', async ({ page }) => {
    await page.goto('/packages/langtang-valley-trek');
    const departures = page.getByRole('list').filter({ hasText: 'Sold out' });
    await expect(departures.getByText('Departed')).toBeVisible();
    await expect(departures.getByText('Sold out')).toBeVisible();
    await expect(departures.getByText('Cancelled')).toBeVisible();
    // Only open dates get a "Book this date" link: 6 dates, 3 blocked.
    await expect(departures.getByRole('link', { name: /book this date/i })).toHaveCount(3);

    await page.goto('/packages/langtang-valley-trek/book');
    await expect(page.getByRole('radio')).toHaveCount(6);
    await expect(page.getByRole('radio', { disabled: true })).toHaveCount(3);
    await expect(page.getByText(/cannot be booked: sold out/i)).toBeVisible();
  });

  test('people cannot go over the seats left', async ({ page }) => {
    await page.goto('/packages/langtang-valley-trek');
    // The date with 2 seats left.
    const row = page
      .getByRole('listitem')
      .filter({ has: page.getByText('2 seats left', { exact: true }) });
    await row.getByRole('link', { name: /book this date/i }).click();
    // The date is chosen already: straight to the number of people.
    await expect(page.getByRole('heading', { name: 'How many people' })).toBeVisible();

    const more = page.getByRole('button', { name: 'One more person' });
    await more.click();
    await expect(page.getByLabel('Number of people')).toHaveValue('2');
    await expect(more).toBeDisabled();

    await page.getByLabel('Number of people').fill('5');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Not enough seats left for that many people.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'How many people' })).toBeVisible();
  });

  test('unknown package is a 404', async ({ page }) => {
    const res = await page.goto('/packages/no-such-trek');
    expect(res?.status()).toBe(404);
  });
});
