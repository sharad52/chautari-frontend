/**
 * Chautari's Astryx theme: the stone theme with our palette, fonts and shapes.
 * Values point at the tokens in src/app/globals.css, so colors live in one place.
 * After any edit run: npm run theme (it writes src/themes/built)
 */
import { defineTheme } from '@astryxdesign/core/theme';
import { stoneTheme } from '@astryxdesign/theme-stone';

/** Astryx text boxes drop the outline and only tint the border; this is the site's focus ring. */
const FOCUS_RING = {
  ':focus-within': {
    outlineWidth: '2px',
    outlineStyle: 'solid',
    outlineColor: 'var(--color-marigold-600)',
    outlineOffset: '2px',
  },
};

export const chautariTheme = defineTheme({
  name: 'chautari',
  extends: stoneTheme,
  typography: {
    scale: { base: 16, ratio: 1.25 },
    body: { family: 'var(--font-body)', fallbacks: 'ui-sans-serif, system-ui, sans-serif' },
    heading: { family: 'var(--font-heading)', fallbacks: 'ui-serif, Georgia, serif' },
  },
  tokens: {
    '--color-accent': 'var(--color-pipal-700)',
    '--color-accent-muted': 'var(--color-pipal-100)',
    '--color-on-accent': 'var(--color-stone-50)',
    '--color-text-accent': 'var(--color-pipal-700)',
    '--color-icon-accent': 'var(--color-pipal-700)',

    '--color-background-body': 'var(--color-stone-50)',
    '--color-background-surface': 'var(--color-stone-25)',
    '--color-background-card': 'var(--color-stone-25)',
    '--color-background-popover': 'var(--color-stone-25)',
    '--color-background-muted': 'var(--color-stone-100)',

    '--color-text-primary': 'var(--color-stone-900)',
    '--color-text-secondary': 'var(--color-stone-700)',
    '--color-icon-primary': 'var(--color-stone-900)',
    '--color-icon-secondary': 'var(--color-stone-700)',

    '--color-border': 'var(--color-stone-200)',
    '--color-border-emphasized': 'var(--color-stone-300)',
    '--color-border-control': 'var(--color-stone-500)',

    '--color-background-green': 'var(--color-pipal-100)',
    '--color-text-green': 'var(--color-pipal-800)',
    '--color-background-yellow': 'var(--color-marigold-100)',
    '--color-text-yellow': 'var(--color-stone-900)',
    '--color-border-yellow': 'var(--color-marigold-400)',
    '--color-background-red': 'var(--color-brick-100)',
    '--color-text-red': 'var(--color-brick-700)',
    '--color-background-gray': 'var(--color-stone-100)',
    '--color-text-gray': 'var(--color-stone-700)',
    '--color-error': 'var(--color-brick-600)',
    '--color-text-error': 'var(--color-brick-700)',

    '--radius-element': 'var(--radius-control)',
    '--radius-container': 'var(--radius-card)',
    '--shadow-low': 'var(--shadow-soft)',
    '--shadow-med': 'var(--shadow-lift)',

    // Touch targets of at least 44px.
    '--size-element-sm': '2.75rem',
    '--size-element-md': '3rem',
    '--size-element-lg': '3.25rem',
  },
  components: {
    button: {
      base: { fontWeight: '600', paddingInline: '1.25rem' },
      'size:lg': { fontSize: '1.125rem', paddingInline: '1.75rem' },
      'variant:primary': {
        ':hover': { backgroundColor: 'var(--color-pipal-800)' },
        ':active': { backgroundColor: 'var(--color-pipal-900)' },
      },
      'variant:secondary': {
        backgroundColor: 'var(--color-background-surface)',
        borderWidth: '1px',
        borderColor: 'var(--color-border-control)',
        color: 'var(--color-pipal-800)',
        ':hover': {
          backgroundColor: 'var(--color-pipal-100)',
          borderColor: 'var(--color-pipal-700)',
        },
      },
      'variant:ghost': {
        color: 'var(--color-pipal-700)',
        ':hover': { backgroundColor: 'var(--color-pipal-100)' },
      },
      // The one action on a dark green band.
      'variant:highlight': {
        backgroundColor: 'var(--color-marigold-400)',
        color: 'var(--color-stone-900)',
      },
    },
    badge: {
      base: { fontWeight: '600', fontSize: '0.875rem' },
      'variant:warning': {
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: 'var(--color-marigold-400)',
      },
    },
    'text-input': {
      base: FOCUS_RING,
      'status:error': {
        '--color-border-error': 'var(--color-brick-600)',
        '--color-icon-error': 'var(--color-brick-600)',
      },
    },
    'text-area': {
      base: FOCUS_RING,
      'status:error': {
        '--color-border-error': 'var(--color-brick-600)',
        '--color-icon-error': 'var(--color-brick-600)',
      },
    },
    'field-label': { base: { fontWeight: '600', color: 'var(--color-text-primary)' } },
    'step-label': { base: { fontSize: '0.875rem' } },
    // Admin shell: paper bars with a hairline, page-coloured content between them.
    'app-shell': { base: { backgroundColor: 'var(--color-stone-50)' } },
    'app-shell-header': {
      base: {
        backgroundColor: 'var(--color-stone-25)',
        borderBottomWidth: '1px',
        borderBottomStyle: 'solid',
        borderBottomColor: 'var(--color-stone-200)',
      },
    },
    'app-shell-sidenav': {
      base: {
        backgroundColor: 'var(--color-stone-25)',
        borderRightWidth: '1px',
        borderRightStyle: 'solid',
        borderRightColor: 'var(--color-stone-200)',
      },
    },
    // The current page: pipal tint, bold, and a marigold bar (not colour alone: aria-current too).
    'side-nav-item': {
      selected: {
        backgroundColor: 'var(--color-pipal-100)',
        color: 'var(--color-pipal-800)',
        fontWeight: '600',
        boxShadow: 'inset 3px 0 0 var(--color-marigold-600)',
      },
    },
    'avatar-fallback': {
      base: {
        backgroundColor: 'var(--color-pipal-700)',
        color: 'var(--color-stone-50)',
        fontFamily: 'var(--font-family-heading)',
      },
    },
  },
});
