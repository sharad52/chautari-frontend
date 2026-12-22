import { handleRefresh } from '@/server/session/refresh';

/** Rotates the visitor's tokens, then goes back to `returnTo` (internal paths only). */
export function GET(request: Request): Promise<Response> {
  return handleRefresh(request, 'visitor');
}
