import { sessionSummary } from '@/server/session/summary';

/**
 * GET /api/session: what the header needs to show the Login or account menu.
 * Never cached; holds no email, id or token.
 */
export async function GET(): Promise<Response> {
  return Response.json(await sessionSummary(), {
    headers: { 'cache-control': 'no-store, private' },
  });
}
