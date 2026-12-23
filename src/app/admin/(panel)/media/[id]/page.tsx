import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { FormSection } from '@/components/admin/FormSection';
import { MediaDetailForm } from '@/components/admin/media/MediaDetailForm';
import { rowActionStyles } from '@/components/admin/rowActions';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { formatTimestamp } from '@/lib/dates';
import { isBackendError } from '@/server/api';
import { loadMediaDetail } from '@/server/admin/media';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.media;

async function load(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { accessToken } = await requireSuperadmin(`/admin/media/${id}`);
  try {
    return { ok: true as const, m: await loadMediaDetail(accessToken, id) };
  } catch (e) {
    if (isBackendError(e) && e.status === 404) notFound();
    return { ok: false as const };
  }
}

export async function generateMetadata({
  params,
}: PageProps<'/admin/media/[id]'>): Promise<Metadata> {
  const r = await load((await params).id);
  return { title: r.ok ? r.m.filename : l.title };
}

export default async function MediaDetailPage({ params }: PageProps<'/admin/media/[id]'>) {
  const r = await load((await params).id);
  if (!r.ok) {
    return (
      <div className="flex flex-col gap-8">
        <AdminPageHeader title={l.title} />
        <ErrorState title={l.loadError} />
      </div>
    );
  }
  const { m } = r;
  const facts = [
    { label: l.facts.type, value: m.mimeType.replace('image/', '').toUpperCase() },
    {
      label: l.facts.size,
      value: l.sizeKb(new Intl.NumberFormat('en').format(Math.round(m.bytes / 1024))),
    },
    { label: l.facts.dimensions, value: l.dimensions(m.width, m.height) },
    { label: l.facts.added, value: formatTimestamp(m.createdAt) },
  ];
  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader title={m.filename} description={l.detailDescription} />
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,20rem)_1fr]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-card border border-stone-200 bg-stone-100">
          <Image
            src={m.url}
            alt={m.alt}
            fill
            unoptimized
            sizes="(min-width: 768px) 20rem, 100vw"
            className="object-contain"
          />
        </div>
        <dl className="grid grid-cols-2 gap-4">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="text-sm text-stone-700">{f.label}</dt>
              <dd className="font-semibold tabular-nums">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <FormSection title={l.sections.used.title} description={l.sections.used.description}>
        {m.uses.length === 0 ? (
          <p className="text-stone-700">{l.notUsed}</p>
        ) : (
          <ul className="divide-y divide-stone-200 rounded-card border border-stone-200 bg-stone-25">
            {m.uses.map((u) => (
              <li
                key={`${u.type}-${u.title}`}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3"
              >
                <span className="text-sm text-stone-700">{u.label}</span>
                {u.href ? (
                  <Link href={u.href} className={rowActionStyles}>
                    {u.title}
                  </Link>
                ) : (
                  <span className="font-semibold">{u.title}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </FormSection>

      <MediaDetailForm
        id={m.id}
        version={m.version}
        filename={m.filename}
        usedCount={m.uses.length}
        initial={{
          defaultAlt: m.alt,
          author: m.credit?.author ?? '',
          license: m.credit?.license ?? '',
          licenseUrl: m.credit?.licenseUrl ?? '',
          sourceUrl: m.credit?.sourceUrl ?? '',
        }}
      />
    </div>
  );
}
