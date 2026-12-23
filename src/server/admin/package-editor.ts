import 'server-only';
import type { MediaOption } from '@/components/admin/ImagePicker';
import {
  loadDestinationOptions,
  loadGuideOptions,
  loadMediaOptions,
  loadRouteChoices,
  type Option,
} from './editor-data';

export type PackageEditorData = {
  destinations: Option[];
  routes: Array<Option & { destinationId: string; days: number }>;
  guides: Option[];
  media: MediaOption[];
};

/** The choices the package form offers. */
export async function loadPackageEditorData(token: string): Promise<PackageEditorData> {
  const [destinations, routes, guides, media] = await Promise.all([
    loadDestinationOptions(token),
    loadRouteChoices(token),
    loadGuideOptions(token),
    loadMediaOptions(token),
  ]);
  return {
    destinations: destinations.filter((d) => d.status !== 'archived'),
    routes,
    guides,
    media,
  };
}
