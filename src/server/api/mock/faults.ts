import 'server-only';
import { BackendError, codeForStatus } from '../errors';

/**
 * Simulated failures for development and tests. MOCK_FAULTS is a list like
 * "public.listDestinations=500,auth.login=429": each named call then throws
 * a BackendError with that status.
 */
export function parseFaults(spec: string): Map<string, number> {
  const faults = new Map<string, number>();
  for (const part of spec.split(',')) {
    const [name, status] = part.split('=').map((s) => s.trim());
    const n = Number(status);
    if (name && Number.isInteger(n) && n >= 400 && n <= 599) faults.set(name, n);
  }
  return faults;
}

export function checkFault(faults: Map<string, number>, name: string): void {
  const status = faults.get(name);
  if (status === undefined) return;
  throw new BackendError(status, codeForStatus(status), status === 429 ? { retryAfter: 60 } : {});
}

/** Wraps every (async) method of `group` so a configured fault rejects before it runs. */
export function withFaults<T extends object>(
  faults: Map<string, number>,
  prefix: string,
  group: T,
): T {
  if (faults.size === 0) return group;
  const wrapped: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(group)) {
    wrapped[key] =
      typeof value === 'function'
        ? async (...args: unknown[]) => {
            checkFault(faults, `${prefix}.${key}`);
            return (value as (...a: unknown[]) => unknown)(...args);
          }
        : value;
  }
  return wrapped as T;
}
