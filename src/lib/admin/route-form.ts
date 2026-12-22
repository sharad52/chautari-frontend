import type { z } from 'zod';
import { getDictionary } from '@/i18n';
import { routeInputSchema, type RouteInput } from '@/lib/schemas';
import { changedKeys } from './content-state';
import { fieldErrorsOf } from './field-messages';
import { formReader, numText, optionalDecimal, whole } from './form-read';
import { slugify } from './slug';

/** One day of the itinerary as typed. Numbers stay text so a failed save shows them as written. */
export type RouteDayValues = {
  title: string;
  description: string;
  from: string;
  to: string;
  altitudeM: string;
  walkingHours: string;
  distanceKm: string;
  stay: string;
  meals: string[];
  lat: string;
  lng: string;
};

export type RouteFormValues = {
  name: string;
  slug: string;
  destinationId: string;
  summary: string;
  distanceKm: string;
  days: RouteDayValues[];
};

export const emptyDay = (): RouteDayValues => ({
  title: '',
  description: '',
  from: '',
  to: '',
  altitudeM: '',
  walkingHours: '',
  distanceKm: '',
  stay: 'teahouse',
  meals: [],
  lat: '',
  lng: '',
});

export const emptyRouteForm: RouteFormValues = {
  name: '',
  slug: '',
  destinationId: '',
  summary: '',
  distanceKm: '',
  days: [emptyDay()],
};

/** A route has no fields outside the form. */
export type RouteCarry = Record<string, never>;
export const NEW_ROUTE_CARRY: RouteCarry = {};

export const MAX_DAYS = 60;

export function toRouteFormValues(r: z.input<typeof routeInputSchema>): RouteFormValues {
  return {
    name: r.name,
    slug: r.slug,
    destinationId: r.destinationId,
    summary: r.summary ?? '',
    distanceKm: numText(r.distanceKm),
    days: r.days.map((d) => ({
      title: d.title,
      description: d.description,
      from: d.from,
      to: d.to,
      altitudeM: numText(d.altitudeM),
      walkingHours: numText(d.walkingHours),
      distanceKm: numText(d.distanceKm),
      stay: d.stay,
      meals: [...d.meals],
      lat: numText(d.coords[0]),
      lng: numText(d.coords[1]),
    })),
  };
}

export const changedRouteFields = (a: RouteFormValues, b: RouteFormValues) => changedKeys(a, b);

function readValues(fd: FormData): RouteFormValues {
  const { str, all, indexes } = formReader(fd);
  const rows = indexes('days', 'title', MAX_DAYS + 1);
  return {
    name: str('name'),
    slug: str('slug'),
    destinationId: str('destinationId'),
    summary: str('summary'),
    distanceKm: str('distanceKm'),
    days: rows.map((i) => {
      const p = `days.${i}`;
      return {
        title: str(`${p}.title`),
        description: str(`${p}.description`),
        from: str(`${p}.from`),
        to: str(`${p}.to`),
        altitudeM: str(`${p}.altitudeM`),
        walkingHours: str(`${p}.walkingHours`),
        distanceKm: str(`${p}.distanceKm`),
        stay: str(`${p}.stay`),
        meals: all(`${p}.meals`),
        lat: str(`${p}.coords.0`),
        lng: str(`${p}.coords.1`),
      };
    }),
  };
}

/** A coordinate: required, a decimal number. */
const coord = (s: string) => {
  const n = optionalDecimal(s);
  return n === null ? undefined : n;
};

const DECIMAL_FIELDS = /(^|\.)(walkingHours|distanceKm|coords\.\d)$/;

export type RouteFormResult =
  { ok: true; input: RouteInput } | { ok: false; fieldErrors: Record<string, string> };

/**
 * Reads the posted route on the server with the backend's schema. Days are
 * numbered 1..n in the order the owner sees them; errors use the posted row
 * order, which is that same order.
 */
export function parseRouteForm(fd: FormData): { values: RouteFormValues; result: RouteFormResult } {
  const v = readValues(fd);
  const parsed = routeInputSchema.safeParse({
    name: v.name,
    slug: v.slug.trim() || slugify(v.name),
    destinationId: v.destinationId,
    summary: v.summary,
    distanceKm: optionalDecimal(v.distanceKm),
    days: v.days.map((d, i) => ({
      day: i + 1,
      title: d.title,
      description: d.description,
      from: d.from,
      to: d.to,
      altitudeM: whole(d.altitudeM),
      walkingHours: optionalDecimal(d.walkingHours),
      distanceKm: optionalDecimal(d.distanceKm),
      stay: d.stay,
      meals: d.meals,
      coords: [coord(d.lat), coord(d.lng)],
    })),
  });
  if (parsed.success) return { values: v, result: { ok: true, input: parsed.data } };

  const m = getDictionary('en').admin.form.messages;
  const fieldErrors = fieldErrorsOf(parsed.error.issues);
  // A typo in a decimal field is "not a number", not "not a whole number".
  for (const [path, message] of Object.entries(fieldErrors)) {
    if (DECIMAL_FIELDS.test(path) && message === m.wholeNumber) fieldErrors[path] = m.number;
  }
  return { values: v, result: { ok: false, fieldErrors } };
}
