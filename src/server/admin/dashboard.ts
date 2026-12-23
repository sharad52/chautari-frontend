import 'server-only';
import type { BookingStatus } from '@/lib/schemas';
import type { AdminContentApi, AdminSalesApi } from '@/server/api/types';

export const DRAFT_TYPES = [
  'destinations',
  'routes',
  'guides',
  'packages',
  'pages',
  'faqs',
  'testimonials',
] as const;
export type DraftType = (typeof DRAFT_TYPES)[number];

/** What the dashboard shows for a draft: nothing more leaves the server. */
export type DraftSummary = {
  id: string;
  type: DraftType;
  name: string;
  updatedAt: string;
  href: string;
};

type Listed = { id: string; updatedAt: string } & Partial<
  Record<'name' | 'title' | 'question' | 'authorName', string>
>;
export type DraftSource = {
  [K in DraftType]: { list: AdminContentApi[K]['list'] };
};

const nameOf = (r: Listed) => r.name ?? r.title ?? r.question ?? r.authorName ?? r.id;

/** The newest drafts across every content type, for the dashboard. */
export async function listRecentDrafts(
  api: DraftSource,
  token: string,
  limit = 8,
): Promise<DraftSummary[]> {
  const pages = await Promise.all(
    DRAFT_TYPES.map(async (type) => {
      const page = await api[type].list(token, {
        status: 'draft',
        sort: '-updatedAt',
        pageSize: limit,
      });
      return (page.items as Listed[]).map((r): DraftSummary => ({
        id: r.id,
        type,
        name: nameOf(r),
        updatedAt: r.updatedAt,
        href: `/admin/${type}/${r.id}`,
      }));
    }),
  );
  return pages
    .flat()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit);
}

/** The bookings that wait for the agency, and the newest ones, for the dashboard. */
export type BookingOverview = {
  waiting: { toConfirm: number; cancellationRequests: number; unpaid: number };
  recent: Array<{
    id: string;
    bookingNumber: string;
    packageTitle: string;
    departureDate: string;
    status: BookingStatus;
    createdAt: string;
  }>;
};

export async function loadBookingOverview(
  api: Pick<AdminSalesApi['bookings'], 'list'>,
  token: string,
  limit = 5,
): Promise<BookingOverview> {
  const count = (status: BookingStatus) =>
    api.list(token, { status, pageSize: 1 }).then((p) => p.total);
  const [toConfirm, cancellationRequests, unpaid, recent] = await Promise.all([
    count('pending_confirmation'),
    count('cancellation_requested'),
    count('pending_payment'),
    api.list(token, { sort: '-createdAt', pageSize: limit }),
  ]);
  return {
    waiting: { toConfirm, cancellationRequests, unpaid },
    recent: recent.items.map((b) => ({
      id: b.id,
      bookingNumber: b.bookingNumber,
      packageTitle: b.snapshot.packageTitle,
      departureDate: b.snapshot.departureDate,
      status: b.status,
      createdAt: b.createdAt,
    })),
  };
}
