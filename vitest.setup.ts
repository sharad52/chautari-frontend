import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Vitest globals are off, so Testing Library cannot register this itself.
// Only unmount in jsdom tests; node tests have no document.
afterEach(() => {
  if (typeof document !== 'undefined') cleanup();
});
