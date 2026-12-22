import { describe, expect, it } from 'vitest';
import { base32Decode, base32Encode, totp, totpStep, verifyTotp } from './totp';

// RFC 6238 appendix B, SHA-1 secret "12345678901234567890".
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('totp', () => {
  it('matches the RFC 6238 test vectors (6 digits)', () => {
    expect(totp(SECRET, new Date(59_000))).toBe('287082');
    expect(totp(SECRET, new Date(1_111_111_109_000))).toBe('081804');
    expect(totp(SECRET, new Date(1_234_567_890_000))).toBe('005924');
    expect(totp(SECRET, new Date(20_000_000_000_000))).toBe('353130');
  });

  it('round-trips base32', () => {
    const bytes = Buffer.from('12345678901234567890');
    expect(base32Encode(bytes)).toBe(SECRET);
    expect(base32Decode(SECRET).equals(bytes)).toBe(true);
    expect(base32Decode('gezd gnbv-gy3t')).toEqual(base32Decode('GEZDGNBVGY3T'));
  });

  it('accepts the code of the current step and one step either side', () => {
    const at = new Date(1_234_567_890_000);
    const step = totpStep(at);
    expect(verifyTotp(SECRET, totp(SECRET, at), at)).toBe(step);
    expect(verifyTotp(SECRET, totp(SECRET, new Date(at.getTime() - 30_000)), at)).toBe(step - 1);
    expect(verifyTotp(SECRET, totp(SECRET, new Date(at.getTime() + 30_000)), at)).toBe(step + 1);
    expect(verifyTotp(SECRET, totp(SECRET, new Date(at.getTime() - 90_000)), at)).toBeNull();
    expect(verifyTotp(SECRET, '12345', at)).toBeNull();
    expect(verifyTotp(SECRET, 'abcdef', at)).toBeNull();
  });
});
