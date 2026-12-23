import { notFound } from 'next/navigation';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { uuidSchema } from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { serverEnv } from '@/server/env';
import { assertSameOrigin } from '@/server/security/csrf';

const outcomeSchema = z.enum(['paid', 'failed', 'cancelled', 'pending']);

/**
 * Mock mode only: the test provider reports an outcome, as its signed webhook
 * would, then sends the browser back to /payments/return with a full page
 * redirect, like a real provider. A plain form post, not a Server Action, so
 * the address bar follows every redirect.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteContext<'/mock-checkout/[paymentId]/complete'>,
) {
  await assertSameOrigin();
  const checkout = getApi().mockCheckout;
  if (serverEnv().apiMode !== 'mock' || !checkout) notFound();
  const id = uuidSchema.safeParse((await params).paymentId);
  const outcome = outcomeSchema.safeParse((await request.formData()).get('outcome'));
  if (!id.success || !outcome.success) notFound();
  let target = `/mock-checkout/${id.data}`;
  try {
    target = (await checkout.complete(id.data, outcome.data)).returnUrl;
  } catch (e) {
    // Finished already: the checkout page says so.
    if (!isBackendError(e)) throw e;
  }
  return NextResponse.redirect(new URL(target, request.nextUrl.origin), 303);
}
