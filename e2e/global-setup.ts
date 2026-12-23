import type { FullConfig } from '@playwright/test';

/**
 * A just-started production server answers its first request to each route in
 * seconds (it loads that route's code then). Load every route once before the
 * tests start, so the first tests do not time out on that warm-up.
 */
const ROUTES = [
  '/',
  '/destinations',
  '/packages',
  '/guides',
  '/when-to-go',
  '/contact',
  '/account/bookings',
  '/booking/langtang-valley-trek',
  '/login',
  '/signup',
  '/forgot-password',
  '/account',
  '/admin/login',
  '/admin',
  '/api/session',
  '/robots.txt',
];

export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) return;
  await Promise.all(
    ROUTES.map((route) => fetch(new URL(route, baseURL), { redirect: 'manual' }).catch(() => null)),
  );
}
