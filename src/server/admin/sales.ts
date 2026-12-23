import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDictionary } from '@/i18n';
import type { SalesActionState } from '@/lib/admin/sales-state';
import { parseListParams, type ListParams, type ListSpec } from '@/lib/list-params';
import {
  paymentStatusValueSchema,
  type Money,
  type PageMeta,
  type PaymentStatusValue,
} from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { assertSameOrigin } from '@/server/security/csrf';
import { requireSuperadmin } from '@/server/session/admin';

/*
 * Admin payments (read only: refunds happen in the provider's dashboard) and
 * visitors (only what the agency needs to help them; disabling needs the
 * password again and signs them out everywhere).
 */

type RawParams = Record<string, string | string[] | undefined>;

export const PAYMENT_STATUSES = paymentStatusValueSchema.options;
export const paymentListSpec: ListSpec = {
  sorts: ['createdAt'],
  defaultSort: '-createdAt',
  statuses: PAYMENT_STATUSES,
};

export type PaymentRow = {
  id: string;
  bookingNumber: string;
  amount: Money;
  status: PaymentStatusValue;
  provider: string;
  providerReference: string | null;
  createdAt: string;
  verifiedAt: string | null;
};

export async function loadPaymentList(
  token: string,
  raw: RawParams,
): Promise<{ spec: ListSpec; params: ListParams; page: PageMeta & { items: PaymentRow[] } }> {
  const params = parseListParams(raw, paymentListSpec);
  const result = await getApi().sales.payments.list(token, {
    page: params.page,
    pageSize: params.pageSize,
    sort: '-createdAt',
    ...(params.q ? { q: params.q } : {}),
    ...(params.status ? { status: params.status as PaymentStatusValue } : {}),
  });
  return {
    spec: paymentListSpec,
    params,
    page: {
      ...result,
      items: result.items.map((p) => ({
        id: p.id,
        bookingNumber: p.bookingNumber,
        amount: p.amount,
        status: p.status,
        provider: p.provider,
        providerReference: p.providerReference ?? null,
        createdAt: p.createdAt,
        verifiedAt: p.verifiedAt ?? null,
      })),
    },
  };
}

export const VISITOR_STATUSES = ['active', 'disabled'] as const;
export const visitorListSpec: ListSpec = {
  sorts: ['createdAt', 'fullName'],
  defaultSort: '-createdAt',
  statuses: VISITOR_STATUSES,
};

export type VisitorRow = {
  id: string;
  fullName: string;
  email: string;
  country: string;
  status: 'active' | 'disabled';
  bookingCount: number;
  createdAt: string;
};

export async function loadVisitorList(
  token: string,
  raw: RawParams,
): Promise<{ spec: ListSpec; params: ListParams; page: PageMeta & { items: VisitorRow[] } }> {
  const params = parseListParams(raw, visitorListSpec);
  const byName = params.sort.replace(/^-/, '') === 'fullName';
  const result = await getApi().sales.visitors.list(token, {
    page: params.page,
    pageSize: params.pageSize,
    sort: byName ? 'fullName' : '-createdAt',
    ...(params.q ? { q: params.q } : {}),
    ...(params.status ? { status: params.status as 'active' | 'disabled' } : {}),
  });
  return {
    spec: visitorListSpec,
    params,
    page: {
      ...result,
      items: result.items.map((v) => ({
        id: v.id,
        fullName: v.fullName,
        email: v.email,
        country: v.country,
        status: v.status,
        bookingCount: v.bookingCount,
        createdAt: v.createdAt,
      })),
    },
  };
}

export type VisitorDetail = VisitorRow & {
  phone: string;
  lastLoginAt: string | null;
  bookingNumbers: string[];
};

export async function loadVisitorDetail(token: string, id: string): Promise<VisitorDetail | null> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return null;
  try {
    const v = await getApi().sales.visitors.get(token, parsed.data);
    return {
      id: v.id,
      fullName: v.fullName,
      email: v.email,
      country: v.country,
      status: v.status,
      bookingCount: v.bookingCount,
      createdAt: v.createdAt,
      phone: v.phone,
      lastLoginAt: v.lastLoginAt ?? null,
      bookingNumbers: v.bookingNumbers,
    };
  } catch (e) {
    if (isBackendError(e) && e.status === 404) return null;
    throw e;
  }
}

const accessSchema = z.object({ id: z.uuid(), action: z.enum(['disable', 'enable']) });

/** Disable or enable a visitor account. Disabling needs the password again (backend 403). */
export async function runSetVisitorStatus(form: FormData): Promise<SalesActionState> {
  await assertSameOrigin();
  const a = getDictionary('en').admin.visitors.access;
  const parsed = accessSchema.safeParse({ id: form.get('id'), action: form.get('action') });
  if (!parsed.success) return { status: 'error', message: a.errors.general, at: Date.now() };
  const { id, action } = parsed.data;
  const path = `/admin/visitors/${id}`;
  const { accessToken } = await requireSuperadmin(path);
  try {
    await getApi().sales.visitors.setStatus(accessToken, id, action);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.code === 'reauth_required') return { status: 'reauth', at: Date.now() };
    const message = e.status === 404 ? a.errors.gone : a.errors.general;
    return { status: 'error', message, at: Date.now() };
  }
  revalidatePath(path);
  revalidatePath('/admin/visitors');
  return {
    status: 'saved',
    message: action === 'disable' ? a.disabled : a.enabled,
    at: Date.now(),
  };
}
