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
  price: {
    from: 'From',
    perPerson: 'per person',
    noPackages: 'No packages yet',
  },
  seasons: {
    spring: 'Spring',
    summer: 'Summer (monsoon)',
    autumn: 'Autumn',
    winter: 'Winter',
  },
  destinations: {
    metaTitle: 'Trekking destinations in Nepal',
    metaDescription:
      'Compare treks in Nepal by region, days, difficulty and price. Every destination shows its route day by day and packages from local agencies.',
    title: 'Trekking destinations',
    lead: 'Filter by region, length, difficulty or budget. Prices are per person, in the currency the agency charges.',
    results: (n: number) => (n === 1 ? '1 destination' : `${n} destinations`),
    activeFilters: (n: number) => (n === 1 ? '1 filter on' : `${n} filters on`),
    clearFilters: 'Clear all filters',
    emptyTitle: 'No treks match those filters',
    emptyBody: 'Try fewer filters, a longer trip or a bigger budget.',
    filters: {
      title: 'Filters',
      search: 'Search',
      searchPlaceholder: 'Name, village or region',
      region: 'Region',
      anyRegion: 'Any region',
      difficulty: 'Difficulty',
      anyDifficulty: 'Any difficulty',
      days: 'Number of days',
      minDays: 'At least',
      maxDays: 'At most',
      budget: 'Budget per person',
      budgetAmount: 'Up to',
      currency: 'Currency',
      budgetHint: 'Only matches packages priced in this currency. We never convert.',
      sort: 'Sort by',
      apply: 'Show treks',
      autoNote: 'Results update when you change a list choice.',
    },
    sorts: {
      popular: 'Most popular',
      'price-asc': 'Price, low to high',
      'price-desc': 'Price, high to low',
      'days-asc': 'Shortest first',
      'days-desc': 'Longest first',
      name: 'Name, A to Z',
    },
  },
  destination: {
    sectionsLabel: 'On this page',
    sections: {
      overview: 'Overview',
      route: 'Route',
      packages: 'Packages',
      guides: 'Guides',
    },
    facts: {
      label: 'Key facts',
      days: 'Typical length',
      maxAltitude: 'Highest point',
      difficulty: 'Difficulty',
      seasons: 'Best seasons',
      startEnd: 'Start and finish',
      price: 'Price',
    },
    startEnd: (start: string, end: string) =>
      start === end ? `${start} (return)` : `${start} to ${end}`,
    route: {
      lead: (days: number) =>
        `A reference route of ${days} walking days. Each package below lists its own plan.`,
      day: (n: number) => `Day ${n}`,
      sleep: 'Night at',
      highPoint: 'High point',
      hours: (h: number) => `about ${h} ${h === 1 ? 'hour' : 'hours'} walking`,
      mapLabel: (name: string) => `Map of the ${name} route`,
      mapLoading: 'Loading the map…',
      mapNote: 'The map is an extra: the day-by-day list has the same route.',
      mapAttribution: '© OpenStreetMap contributors',
    },
    packages: {
      lead: 'Packages from local agencies. Compare what is included before you choose.',
      empty: 'No packages for this destination yet.',
      agency: 'Agency',
      guide: 'Guide',
      noGuide: 'Assigned before departure',
      duration: 'Length',
      group: 'Group size',
      groupRange: (min: number, max: number) => (min === max ? `${min}` : `${min}–${max} people`),
      nextDeparture: 'Next departure',
      noDeparture: 'No open dates',
      seatsLeft: (n: number) => (n === 1 ? '1 seat left' : `${n} seats left`),
      view: 'See package',
    },
    guides: {
      lead: 'Guides who walk this route with the agencies above.',
      empty: 'No guides listed for this destination yet.',
      languages: 'Languages',
      experience: (years: number) => `${years} years guiding`,
    },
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
