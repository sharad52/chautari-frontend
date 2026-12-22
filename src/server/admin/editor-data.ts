import 'server-only';
import type { MediaOption } from '@/components/admin/ImagePicker';
import type { ContentStatus } from '@/lib/schemas';
import { getApi } from '@/server/api';
import { toMediaOption } from './upload';

/** A choice in a select: the id, a name and its status, so drafts can be marked. */
export type Option = { id: string; name: string; status: ContentStatus };

/** The image library for a form's pickers (newest first, first 100). */
export async function loadMediaOptions(token: string): Promise<MediaOption[]> {
  const page = await getApi().admin.media.list(token, { pageSize: 100 });
  return page.items.map(toMediaOption);
}

/** The routes of one destination, by name, for the destination's route choice. */
export async function loadRouteOptions(token: string, destinationId: string): Promise<Option[]> {
  const page = await getApi().admin.routes.list(token, {
    pageSize: 100,
    sort: 'name',
    filters: { destinationId },
  });
  return page.items
    .filter((r) => r.status !== 'archived')
    .map((r) => ({ id: r.id, name: r.name, status: r.status }));
}

/** Every destination, by name, for selects. */
export async function loadDestinationOptions(token: string): Promise<Option[]> {
  const page = await getApi().admin.destinations.list(token, { pageSize: 100, sort: 'name' });
  return page.items.map((d) => ({ id: d.id, name: d.name, status: d.status }));
}
