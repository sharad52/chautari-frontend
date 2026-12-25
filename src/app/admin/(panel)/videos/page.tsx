import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { VideosForm } from '@/components/admin/videos/VideosForm';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { formatTimestamp } from '@/lib/dates';
import { loadVideos } from '@/server/admin/videos';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.videos;

export const metadata: Metadata = { title: l.title };

export default async function VideosPage() {
  const { accessToken } = await requireSuperadmin('/admin/videos');
  let videos;
  try {
    videos = await loadVideos(accessToken);
  } catch {
    return (
      <div className="flex flex-col gap-8">
        <AdminPageHeader title={l.title} description={l.description} />
        <ErrorState title={l.loadError} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader
        title={l.title}
        description={`${l.description} ${l.lastSaved(formatTimestamp(videos.updatedAt))}`}
      />
      <VideosForm version={videos.version} initial={videos.values} />
    </div>
  );
}
