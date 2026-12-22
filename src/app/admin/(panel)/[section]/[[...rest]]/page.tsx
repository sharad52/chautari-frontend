import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { navItem } from '@/components/admin/adminNav';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDictionary } from '@/i18n';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en').admin;

/**
 * Screens the menu links to before they are built. Each module replaces this
 * with its own route. Only the menu's own sections exist; anything else is a 404.
 */
export async function generateMetadata({
  params,
}: PageProps<'/admin/[section]/[[...rest]]'>): Promise<Metadata> {
  const item = navItem((await params).section);
  return item ? { title: item.label } : {};
}

export default async function AdminPlaceholderPage({
  params,
}: PageProps<'/admin/[section]/[[...rest]]'>) {
  const { section, rest } = await params;
  const item = navItem(section);
  if (!item) notFound();
  await requireSuperadmin([item.href, ...(rest ?? [])].join('/'));
  const description =
    item.id in t.nav.descriptions
      ? t.nav.descriptions[item.id as keyof typeof t.nav.descriptions]
      : undefined;
  return (
    <>
      <AdminPageHeader title={item.label} description={description} />
      <EmptyState
        className="mt-8"
        title={t.placeholder.title}
        description={t.placeholder.body}
        actions={<ButtonLink href="/admin" variant="secondary" label={t.placeholder.back} />}
      />
    </>
  );
}
