// Checks WCAG 2.2 contrast for the color pairs the design uses.
// Reads the tokens straight from src/app/globals.css, so it stays in step with @theme.
// Run: npm run contrast
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');
const tokens = Object.fromEntries(
  [...css.matchAll(/--color-([a-z]+-\d+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
);

/** [foreground, background, minimum ratio, where it is used] */
const pairs = [
  ['stone-900', 'stone-50', 4.5, 'body text on page'],
  ['stone-900', 'stone-100', 4.5, 'body text on card'],
  ['stone-700', 'stone-50', 4.5, 'secondary text on page'],
  ['stone-700', 'stone-100', 4.5, 'secondary text on card'],
  ['pipal-700', 'stone-50', 4.5, 'links on page'],
  ['pipal-700', 'stone-100', 4.5, 'links on card'],
  ['stone-50', 'pipal-700', 4.5, 'primary button text'],
  ['stone-50', 'pipal-800', 4.5, 'primary button hover'],
  ['pipal-800', 'pipal-100', 4.5, 'green badge'],
  ['stone-900', 'marigold-100', 4.5, 'highlight / sample badge'],
  ['brick-700', 'brick-100', 4.5, 'error badge and message'],
  ['brick-600', 'stone-50', 4.5, 'error text on page'],
  ['stone-50', 'stone-900', 4.5, 'footer text'],
  ['stone-200', 'stone-900', 4.5, 'footer secondary text'],
  ['marigold-400', 'stone-900', 4.5, 'footer link hover / accent on dark'],
  ['marigold-600', 'stone-50', 3, 'focus ring on page (non-text)'],
  ['marigold-600', 'stone-100', 3, 'focus ring on card (non-text)'],
  ['marigold-600', 'marigold-100', 3, 'focus ring on highlight (non-text)'],
  ['marigold-600', 'pipal-100', 3, 'focus ring on green badge (non-text)'],
  ['marigold-400', 'stone-900', 3, 'focus ring on dark footer (non-text)'],
  ['stone-900', 'marigold-400', 4.5, 'highlight button (hero search)'],
  ['pipal-800', 'stone-50', 4.5, 'inverse button on green band'],
  ['stone-50', 'pipal-800', 4.5, 'text on green band'],
  ['pipal-100', 'pipal-800', 4.5, 'secondary text on green band'],
  ['marigold-400', 'pipal-800', 3, 'focus ring on green band (non-text)'],
  ['stone-900', 'marigold-100', 4.5, 'step number'],
  ['stone-500', 'stone-50', 3, 'large muted text / motif'],
  ['stone-500', 'stone-100', 3, 'motif on placeholder (non-text)'],
  ['stone-900', 'stone-25', 4.5, 'body text on paper card'],
  ['stone-700', 'stone-25', 4.5, 'secondary text on paper card'],
  ['pipal-700', 'stone-25', 4.5, 'links on paper card'],
  ['marigold-600', 'stone-25', 3, 'focus ring on paper card (non-text)'],
  ['stone-300', 'stone-25', 1.4, 'card border (decorative, with shadow)'],
  ['stone-50', 'pipal-900', 4.5, 'text on deep band'],
  ['pipal-100', 'pipal-900', 4.5, 'secondary text on deep band'],
  ['marigold-400', 'pipal-900', 3, 'accent and focus ring on deep band'],
  ['stone-50', 'pipal-900', 4.5, 'primary button pressed'],
  ['pipal-800', 'stone-25', 4.5, 'secondary button text'],
  ['stone-500', 'stone-25', 3, 'input and secondary button border (non-text)'],
  ['pipal-700', 'pipal-100', 4.5, 'ghost button hover, current menu item'],
  ['stone-900', 'stone-50', 4.5, 'text on photo chip (stone-50 chip)'],
  ['pipal-800', 'pipal-100', 4.5, 'admin sidebar: current item text'],
  ['marigold-600', 'pipal-100', 3, 'admin sidebar: current item bar (non-text)'],
];

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

let failed = 0;
for (const [fg, bg, min, use] of pairs) {
  if (!tokens[fg] || !tokens[bg]) {
    console.log(`MISSING  ${fg} on ${bg}`);
    failed++;
    continue;
  }
  const r = ratio(tokens[fg], tokens[bg]);
  const ok = r >= min;
  if (!ok) failed++;
  console.log(
    `${ok ? 'pass' : 'FAIL'}  ${r.toFixed(2).padStart(5)}:1  (min ${min})  ${fg} on ${bg}  ${use}`,
  );
}
process.exit(failed ? 1 : 0);
