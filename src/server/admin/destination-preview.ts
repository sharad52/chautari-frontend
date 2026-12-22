import 'server-only';
import { getApi, isBackendError } from '@/server/api';
import {
  isSampleContent,
  toPhoto,
  toRouteDays,
  type DestinationPageDto,
} from '@/server/public/destinations';
import type { ContentStatus } from '@/lib/schemas';

/**
 * A destination in any status, shaped like the public page. Packages and
 * guides are left out: they reach the public page only once they and this
 * destination are published.
 */
export async function loadDestinationPreview(
  token: string,
  id: string,
): Promise<{ page: DestinationPageDto; status: ContentStatus; isSample: boolean }> {
  const api = getApi().admin;
  const d = await api.destinations.get(token, id);
  const [settings, route, cover] = await Promise.all([
    api.siteSettings.get(token),
    d.referenceRouteId ? api.routes.get(token, d.referenceRouteId).catch(notFoundAsNull) : null,
    d.coverImage ? api.media.get(token, d.coverImage.mediaId).catch(notFoundAsNull) : null,
  ]);
  const region = settings.regions.find((r) => r.id === d.regionId);
  return {
    status: d.status,
    isSample: isSampleContent(),
    page: {
      slug: d.slug,
      name: d.name,
      summary: d.summary,
      description: d.description,
      difficulty: d.difficulty,
      typicalDays: d.typicalDays,
      maxAltitudeM: d.maxAltitudeM,
      bestSeasons: d.bestSeasons,
      permits: d.permits,
      startPoint: d.startPoint,
      endPoint: d.endPoint,
      region: region ? { slug: region.slug, name: region.name } : null,
      route: route ? toRouteDays(route.days) : [],
      photo:
        cover && d.coverImage
          ? toPhoto({
              url: cover.url,
              alt: d.coverImage.alt,
              width: cover.width,
              height: cover.height,
              blurDataUrl: cover.blurDataUrl,
              credit: cover.credit,
            })
          : null,
      fromPrice: d.fromPrice,
      packages: [],
      guides: [],
      seo: { title: d.seo.title, description: d.seo.description },
    },
  };
}

function notFoundAsNull(e: unknown): null {
  if (isBackendError(e) && e.status === 404) return null;
  throw e;
}
