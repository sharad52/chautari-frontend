import { handleRefresh } from '@/server/session/refresh';

/** Rotates the superadmin's tokens, then goes back to `returnTo` inside /admin. */
export function GET(request: Request): Promise<Response> {
  return handleRefresh(request, 'admin');
}
