import { describe, expect, it } from 'vitest';
import { parseColorTokens, readColorTokens, token } from './theme-tokens';

describe('theme tokens', () => {
  it('parses color tokens and ignores other variables', () => {
    const css = '@theme { --color-pipal-800: #27441D; --radius-card: 0.75rem; --color-x:#fff; }';
    expect(parseColorTokens(css)).toEqual({ 'pipal-800': '#27441d', x: '#fff' });
  });

  it('reads the tokens the Open Graph image uses from globals.css', async () => {
    const tokens = await readColorTokens();
    for (const name of ['pipal-800', 'stone-50', 'marigold-400', 'pipal-100']) {
      expect(token(tokens, name)).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(() => token(tokens, 'nope-500')).toThrow(/Unknown color token/);
  });
});
