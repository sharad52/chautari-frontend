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
  units: {
    days: (min: number, max: number) =>
      min === max ? `${min} ${min === 1 ? 'day' : 'days'}` : `${min}–${max} days`,
    meters: (formatted: string) => `${formatted} m`,
  },
  difficulty: {
    easy: 'Easy',
    moderate: 'Moderate',
    challenging: 'Challenging',
    strenuous: 'Strenuous',
  },
  destinationCard: {
    days: 'Days',
    maxAltitude: 'Highest point',
    difficulty: 'Difficulty',
  },
  photo: {
    credit: (author: string, license: string) => `Photo: ${author}, ${license}`,
    creditsTitle: 'Photo credits',
    creditsIntro:
      'Placeholder photos from Wikimedia Commons, used under their Creative Commons licenses.',
    source: 'Source',
  },
  home: {
    hero: {
      eyebrow: 'Trekking in Nepal',
      title: 'Find your trek in Nepal, with the price up front',
      lead: 'Compare routes day by day, the highest point and what each package really costs. Then book a departure with a local agency.',
      searchLabel: 'Where do you want to walk?',
      searchPlaceholder: 'Try Everest, Langtang or Mustang',
      searchSubmit: 'Search treks',
      popularLabel: 'Popular searches',
    },
    values: {
      title: 'Why plan with Chautari',
      items: [
        {
          title: 'Clear prices',
          body: 'Every package shows its price per person in NPR or USD, and what it does and does not include. No hidden extras.',
        },
        {
          title: 'Routes day by day',
          body: 'See each day’s walk, where you sleep and the highest point, so you can judge a trek before you book it.',
        },
        {
          title: 'Local guides and agencies',
          body: 'Book with agencies based in Nepal and read about the guides who walk the trail with you.',
        },
      ],
    },
    popular: {
      title: 'Popular treks',
      lead: 'Six classic routes, from a week in Langtang to the high passes of Manaslu.',
      seeAll: 'See all destinations',
    },
    regions: {
      title: 'Treks by region',
      lead: 'Each region has its own landscape, culture and best season.',
    },
    steps: {
      title: 'How booking works',
      items: [
        { title: 'Choose a destination', body: 'Filter by region, days and difficulty.' },
        { title: 'Compare packages', body: 'Price, inclusions, guide and itinerary side by side.' },
        { title: 'Pick a departure', body: 'Choose an open date and see how many seats are left.' },
        {
          title: 'Get a booking number',
          body: 'The agency confirms your place. Look your booking up any time.',
        },
      ],
    },
    guides: {
      title: 'Walk with someone who knows the trail',
      body: 'A good guide knows where the tea is hot, when to rest and how to read the weather. Meet the guides behind each package.',
      cta: 'Meet local guides',
    },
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
  /** One message per ApiError code (src/lib/api/errors.ts). */
  apiErrors: {
    not_found: 'We could not find that. It may have been removed.',
    validation: 'Some details are not right. Check the highlighted fields.',
    sold_out: 'This departure has just sold out. Please choose another date.',
    not_enough_seats: 'There are not enough seats left for that many people.',
    past_departure: 'This departure has already left. Please choose a later date.',
    network: 'We could not reach the server. Check your connection and try again.',
    server: 'Something went wrong on our side. Please try again in a moment.',
  },
  loading: {
    label: 'Loading',
  },
} as const;

export type Dictionary = typeof en;
