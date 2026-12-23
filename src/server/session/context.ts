import 'server-only';
import { randomUUID } from 'node:crypto';
import { headers } from 'next/headers';
import type { CallContext } from '@/server/api';

const IP = /^[0-9a-fA-F:.]{2,45}$/;
const REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;

/**
 * Who is calling, for the backend's rate limits and logs. The client IP is
 * the first X-Forwarded-For hop, which is only trustworthy behind a proxy
 * that sets the header itself (see docs/api/backend-security-requirements.md).
 */
export async function callContext(): Promise<CallContext> {
  const h = await headers();
  const first = h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip')?.trim();
  const incomingId = h.get('x-request-id');
  // Printable ASCII only, cut short: it is shown back in the audit log and sessions list.
  const agent = h
    .get('user-agent')
    ?.replace(/[^\x20-\x7e]/g, '')
    .slice(0, 200);
  return {
    ...(first && IP.test(first) ? { clientIp: first } : {}),
    ...(agent ? { userAgent: agent } : {}),
    requestId: incomingId && REQUEST_ID.test(incomingId) ? incomingId : randomUUID(),
  };
}
