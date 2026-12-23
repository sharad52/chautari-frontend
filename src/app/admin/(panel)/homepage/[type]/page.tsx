import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { SectionForm } from '@/components/admin/homepage/SectionForm';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { homepageSectionTypeSchema } from '@/lib/schemas';
import { loadMediaOptions } from '@/server/admin/editor-data';
import { loadSection, sectionName } from '@/server/admin/homepage';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.homepage;

function typeOf(raw: string) {
  const type = homepageSectionTypeSchema.safeParse(raw);
  if (!type.success) notFound();
  return type.data;
}

export async function generateMetadata({
  params,
}: PageProps<'/admin/homepage/[type]'>): Promise<Metadata> {
  const type = homepageSectionTypeSchema.safeParse((await params).type);
  return { title: type.success ? sectionName(type.data) : l.title };
}

export default async function SectionPage({ params }: PageProps<'/admin/homepage/[type]'>) {
  const type = typeOf((await params).type);
  const { accessToken } = await requireSuperadmin(`/admin/homepage/${type}`);
  const back = (
    <Link
      href="/admin/homepage"
      className="inline-flex min-h-11 w-fit items-center gap-2 rounded-control font-semibold text-pipal-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
    >
      <Icon name="arrowLeft" className="size-5" />
      {l.back}
    </Link>
  );
  let data;
  try {
    const [section, media] = await Promise.all([
      loadSection(accessToken, type),
      type === 'hero' ? loadMediaOptions(accessToken) : Promise.resolve([]),
    ]);
    data = { section, media };
  } catch {
    return (
      <div className="flex flex-col gap-6">
        {back}
        <AdminPageHeader title={sectionName(type)} />
        <ErrorState title={l.loadError} />
      </div>
    );
  }
  const { section, media } = data;
  if (!section) notFound();
  return (
    <div className="flex flex-col gap-6">
      {back}
      <AdminPageHeader title={section.name} description={l.editDescription} />
      {section.visible ? null : (
        <p className="max-w-3xl rounded-card border border-marigold-600 bg-marigold-100 p-4 text-stone-900">
          {l.hiddenNote}
        </p>
      )}
      <SectionForm
        type={type}
        version={section.version}
        initial={section.values}
        options={section.options}
        media={media}
      />
    </div>
  );
}
