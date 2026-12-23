import { permanentRedirect } from 'next/navigation';
import { slugSchema, uuidSchema } from '@/lib/schemas';

/** The old browser-only booking page. Booking now needs an account: see /booking/[slug]. */
export default async function OldBookPage({
  params,
  searchParams,
}: PageProps<'/packages/[slug]/book'>) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const target = slugSchema.safeParse(slug);
  if (!target.success) permanentRedirect('/packages');
  const departure = uuidSchema.safeParse(query.departure);
  permanentRedirect(
    `/booking/${target.data}${departure.success ? `?departure=${departure.data}` : ''}`,
  );
}
