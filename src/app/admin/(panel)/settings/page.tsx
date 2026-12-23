import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { SettingsForm } from '@/components/admin/settings/SettingsForm';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { formatTimestamp } from '@/lib/dates';
import { loadMediaOptions } from '@/server/admin/editor-data';
import { loadSettings } from '@/server/admin/settings';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.settings;

export const metadata: Metadata = { title: l.title };

export default async function SettingsPage() {
  const { accessToken } = await requireSuperadmin('/admin/settings');
  let data;
  try {
    const [settings, media] = await Promise.all([
      loadSettings(accessToken),
      loadMediaOptions(accessToken),
    ]);
    data = { settings, media };
  } catch {
    return (
      <div className="flex flex-col gap-8">
        <AdminPageHeader title={l.title} description={l.description} />
        <ErrorState title={l.loadError} />
      </div>
    );
  }
  const { settings, media } = data;
  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader
        title={l.title}
        description={`${l.description} ${l.lastSaved(formatTimestamp(settings.updatedAt))}`}
      />
      <SettingsForm version={settings.version} initial={settings.values} media={media} />
    </div>
  );
}
