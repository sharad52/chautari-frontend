import { describe, expect, it } from 'vitest';
import { readFlash } from './flash';

describe('readFlash', () => {
  it('reads a known code and ignores anything else', () => {
    expect(readFlash('a=1; hst_admin_flash=saved; b=2')).toBe('saved');
    expect(readFlash('hst_admin_flash=<script>')).toBeNull();
    expect(readFlash('other=saved')).toBeNull();
    expect(readFlash('')).toBeNull();
  });
});
