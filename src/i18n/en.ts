/**
 * All UI text, grouped by feature. Add `ne.ts` with the same shape later.
 * Content about places and packages lives in the data, not here.
 */
export const en = {
  site: {
    name: 'Chautari',
    tagline: 'Treks in Nepal, with clear prices',
    description:
      'Explore trekking destinations in Nepal: routes day by day, local guides and transparent prices for each destination.',
  },
  a11y: {
    skipToContent: 'Skip to main content',
    homeLink: 'Chautari, home',
  },
  nav: {
    label: 'Main',
    destinations: 'Destinations',
    guides: 'Guides',
    findBooking: 'Find my booking',
    menu: 'Menu',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
  },
  footer: {
    navLabel: 'Footer',
    about:
      'A chautari is the stone resting platform under a pipal tree on a Nepali trail. Stop here, plan your route, then walk on.',
    sampleNotice:
      'This is an early version. Agencies, guides and prices are sample data, and bookings are demos that are not sent to any agency.',
    mapCredit: 'Maps use data from OpenStreetMap contributors.',
    copyright: (year: number) => `© ${year} Chautari`,
  },
  breadcrumbs: {
    label: 'Breadcrumb',
    home: 'Home',
  },
  badges: {
    sampleData: 'Sample data',
  },
  home: {
    title: 'Find your trek in Nepal',
    lead: 'Compare routes, days on the trail and real prices for each destination, then book a departure with a local agency.',
    browseDestinations: 'Browse destinations',
    meetGuides: 'Meet local guides',
    comingSoon: 'Destinations, packages and guides are on their way.',
  },
  notFound: {
    metaTitle: 'Page not found',
    title: 'This trail does not go anywhere',
    body: 'The page you were looking for does not exist or has moved.',
    backHome: 'Back to the home page',
  },
  error: {
    title: 'Something went wrong',
    body: 'We could not load this page. Check your connection and try again.',
    retry: 'Try again',
    backHome: 'Back to the home page',
    reference: (digest: string) => `Reference: ${digest}`,
  },
  loading: {
    label: 'Loading',
  },
} as const;

export type Dictionary = typeof en;
