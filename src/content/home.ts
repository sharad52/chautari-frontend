/** Editorial content for the home page. Catalog data comes from getApi(). */

/** Quick searches under the hero search box. Plain GET links to the destinations filters. */
export const popularSearches: Array<{ label: string; href: string }> = [
  { label: 'Everest', href: '/destinations?region=everest' },
  { label: 'Annapurna', href: '/destinations?region=annapurna' },
  { label: 'Langtang', href: '/destinations?region=langtang' },
  { label: 'Under 10 days', href: '/destinations?maxDays=10' },
];
