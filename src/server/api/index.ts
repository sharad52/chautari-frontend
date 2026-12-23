import 'server-only';
import { serverEnv } from '@/server/env';
import { callContext } from '@/server/session/context';
import { createHttpApi } from './http';
import { createMockApi } from './mock';
import type { BackendApi } from './types';

export { BackendError, isBackendError } from './errors';
export type * from './types';

/** One instance per server process; kept on globalThis so dev reloads keep the mock's state. */
const holder = globalThis as typeof globalThis & { __hstBackendApi?: BackendApi };

/**
 * The backend for server code. The only place that reads API_MODE: pages,
 * Server Functions and Route Handlers never know whether it is the mock.
 */
export function getApi(): BackendApi {
  if (holder.__hstBackendApi) return holder.__hstBackendApi;
  const env = serverEnv();
  let api: BackendApi;
  if (env.apiMode === 'http') {
    if (!env.backendUrl || !env.bffApiKey)
      throw new Error('API_MODE=http needs BACKEND_URL and BFF_API_KEY');
    api = createHttpApi({
      baseUrl: env.backendUrl,
      bffKey: env.bffApiKey,
      // Outside a request (build, static pages) there are no headers: send none.
      defaultContext: () => callContext().catch(() => undefined),
    });
  } else {
    api = createMockApi({ env: env.mock });
  }
  holder.__hstBackendApi = api;
  return api;
}
