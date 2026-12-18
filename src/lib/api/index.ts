import { env } from '@/lib/env';
import { createHttpApi } from './http';
import { createMockApi } from './mock';
import type { ChautariApi } from './types';

let instance: ChautariApi | null = null;

/** The one place that knows whether data comes from the sample data or the backend. */
export function getApi(): ChautariApi {
  if (!instance) {
    instance =
      env.apiMode === 'http' && env.apiBaseUrl
        ? createHttpApi({ baseUrl: env.apiBaseUrl })
        : createMockApi();
  }
  return instance;
}

export const isDemoMode = env.apiMode === 'mock';

export { ApiError, isApiError, type ApiErrorCode } from './errors';
export type * from './types';
