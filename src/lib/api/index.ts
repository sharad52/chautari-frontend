import { createMockApi } from './mock';
import type { ChautariApi } from './types';

let instance: ChautariApi | null = null;

/**
 * The old sample-data catalog, used by today's pages and the demo booking flow.
 * It never calls a backend, so nothing in the browser can. The real data layer
 * is server-only: src/server/api (getApi from '@/server/api').
 */
export function getApi(): ChautariApi {
  instance ??= createMockApi();
  return instance;
}

export const isDemoMode = true;

export { ApiError, isApiError, type ApiErrorCode } from './errors';
export type * from './types';
