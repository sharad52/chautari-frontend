import type { SearchParamsRecord } from './destination-filters';

/** The guide filters as the list reads them. */
export interface GuideQuery {
  /** Destination slug. */
  destination?: string;
  /** ISO 639-1 code. */
  language?: string;
}

export type GuideFilters = {
  destination: string | null;
  language: string | null;
};

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const languagePattern = /^[a-z]{2}$/;

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? '';
}

/**
 * Reads ?destination= and ?language= from the URL. Values that are not a
 * slug or a two-letter ISO 639-1 code are dropped, so a bad link shows all guides.
 */
export function parseGuideFilters(params: SearchParamsRecord): GuideFilters {
  const destination = first(params.destination).toLowerCase();
  const language = first(params.language).toLowerCase();
  return {
    destination: slugPattern.test(destination) ? destination : null,
    language: languagePattern.test(language) ? language : null,
  };
}

export function toGuideQuery(f: GuideFilters): GuideQuery {
  const q: GuideQuery = {};
  if (f.destination) q.destination = f.destination;
  if (f.language) q.language = f.language;
  return q;
}

export function countGuideFilters(f: GuideFilters): number {
  return (f.destination ? 1 : 0) + (f.language ? 1 : 0);
}
