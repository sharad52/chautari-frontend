import { describe, expect, it } from 'vitest';
import { BackendError, isBackendError } from './errors';

describe('isBackendError', () => {
  it('recognises an error made by another bundle’s copy of the class', () => {
    // Next.js bundles route handlers and pages separately, and getApi() is
    // shared through globalThis, so the instance may come from another copy.
    class OtherCopy extends Error {
      readonly status = 401;
      readonly code = 'unauthorized';
    }
    const foreign = new OtherCopy('Backend 401 unauthorized');
    Object.defineProperty(foreign, Symbol.for('hst.BackendError'), { value: true });
    expect(isBackendError(foreign)).toBe(true);
    expect(foreign instanceof BackendError).toBe(false);
  });

  it('still says no to other errors and look-alikes', () => {
    expect(isBackendError(new BackendError(503, 'server'))).toBe(true);
    expect(isBackendError(new Error('Backend 401 unauthorized'))).toBe(false);
    expect(isBackendError({ status: 401, code: 'unauthorized' })).toBe(false);
    expect(isBackendError(null)).toBe(false);
  });
});
