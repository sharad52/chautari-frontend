/**
 * The logo scene on a 64×64 grid, back to front: sunrise behind a twin-summit
 * "Fishtail" peak, green hills and a three-tiered Nepali pagoda. Colors are
 * token names from globals.css. src/app/icon.svg is the same drawing: change both.
 */
export const brandShapes: ReadonlyArray<{ token: string; d: string }> = [
  { token: 'marigold-100', d: 'M0 0h64v64H0Z' },
  { token: 'marigold-400', d: 'M47 9a7.5 7.5 0 1 1 0 15 7.5 7.5 0 1 1 0-15Z' },
  { token: 'stone-500', d: 'M30 48 46 28l6 5 12-9v26Z' },
  { token: 'stone-700', d: 'M0 50 20 13l5 6.5L30 11l24 39Z' },
  {
    token: 'stone-25',
    d: 'M20 13l5 6.5L30 11l9 14.6-3.5-1.1-3 4.5-4-5-3.5 5.5-4-4.5-3.5 3.5-3-1Z',
  },
  { token: 'pipal-600', d: 'M0 44c10-5 20-4 30 0s22 4 34-2v22H0Z' },
  { token: 'pipal-900', d: 'M0 55c14-5 40-6 64-1v10H0Z' },
  { token: 'marigold-400', d: 'M41.2 24.5h1.6V30h-1.6Z' },
  { token: 'brick-600', d: 'M42 27.5l6 6H36Z' },
  { token: 'marigold-100', d: 'M39 33.5h6V36h-6Z' },
  { token: 'brick-600', d: 'M38.5 36h7l5.5 6H33Z' },
  { token: 'marigold-100', d: 'M36.5 42h11v3h-11Z' },
  { token: 'brick-600', d: 'M35.5 45h13l7 6.5h-27Z' },
  { token: 'marigold-100', d: 'M33.5 51.5h17V57h-17Z' },
  { token: 'pipal-900', d: 'M40.2 52.8h3.6V57h-3.6Z' },
];
