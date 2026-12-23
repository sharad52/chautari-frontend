import 'server-only';
import { pickFromPrice } from '@/lib/money';
import {
  destinationInputSchema,
  destinationUpdateSchema,
  faqInputSchema,
  faqOrderSchema,
  faqUpdateSchema,
  guideInputSchema,
  guideUpdateSchema,
  homepageSectionInputSchema,
  homepageOrderRequestSchema,
  homepageSectionUpdateSchema,
  packageInputSchema,
  packageUpdateSchema,
  pageInputSchema,
  pageUpdateSchema,
  routeInputSchema,
  routeUpdateSchema,
  siteSettingsUpdateSchema,
  departureInputSchema,
  departureUpdateSchema,
  testimonialInputSchema,
  testimonialUpdateSchema,
  type AdminDeparture,
  type AdminDestination,
  type AdminHomepageSection,
  type AdminPackage,
  type AdminRoute,
  type DestinationInput,
  type DestinationUpdate,
  type FaqInput,
  type FaqUpdate,
  type GuideInput,
  type GuideUpdate,
  type PackageInput,
  type PackageUpdate,
  type PageInput,
  type PageUpdate,
  type RouteInput,
  type RouteUpdate,
  type TestimonialInput,
  type TestimonialUpdate,
  type FieldError,
  type ImageRef,
  type Money,
} from '@/lib/schemas';
import { BackendError } from '../errors';
import type { AdminContentApi, AdminListQuery, ContentCrud } from '../types';
import { createCollection, parseOr422, type Collection, type Meta } from './collection';
import type {
  ContentState,
  DepartureRecord,
  DestinationRecord,
  FaqRecord,
  GuideRecord,
  PackageRecord,
  PageRecord,
  RouteRecord,
  TestimonialRecord,
} from './store';

export interface ContentDeps {
  state: ContentState;
  now: () => Date;
  today: () => string;
  newId: () => string;
}

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, 'en');
const byTitle = <T extends { title: string }>(a: T, b: T) => a.title.localeCompare(b.title, 'en');
// Ascending, like every sort here; '-updatedAt' (newest first) reverses it, as in the API contract.
const byUpdated = (a: Meta, b: Meta) => a.updatedAt.localeCompare(b.updatedAt);
const missing = (path: string): FieldError => ({ path, code: 'not_found', message: 'Not found' });

/** FAQs: by position, then oldest first, so FAQs added since the last ordering go last. */
export const byFaqPosition = (
  a: { position: number; createdAt: string },
  b: { position: number; createdAt: string },
) => a.position - b.position || a.createdAt.localeCompare(b.createdAt);

export function createContent({ state, now, today, newId }: ContentDeps) {
  const base = { now, newId };

  const routes: Collection<RouteRecord, RouteInput, RouteUpdate> = createCollection({
    ...base,
    name: 'routes',
    input: routeInputSchema,
    update: routeUpdateSchema,
    searchText: (r: RouteRecord) => `${r.name} ${r.slug}`,
    sorts: { name: byName, updatedAt: byUpdated },
    defaultSort: 'name',
    matches: (r, f) => !f.destinationId || r.destinationId === f.destinationId,
    check: (r) => (destinations.find(r.destinationId) ? [] : [missing('destinationId')]),
    isReferenced: (r) =>
      packages.values().some((p) => p.routeId === r.id) ||
      destinations.values().some((d) => d.referenceRouteId === r.id),
    hasPublishedDependants: (r) =>
      packages.values().some((p) => p.routeId === r.id && p.status === 'published') ||
      destinations.values().some((d) => d.referenceRouteId === r.id && d.status === 'published'),
  });

  /** A destination's route must exist and belong to it (a new destination has none yet). */
  const referenceRouteProblems = (routeId: string | null, id: string | null): FieldError[] => {
    if (!routeId) return [];
    const route = routes.find(routeId);
    if (!route) return [missing('referenceRouteId')];
    if (route.destinationId !== id) {
      return [
        {
          path: 'referenceRouteId',
          code: 'mismatch',
          message: 'Choose a route of this destination.',
        },
      ];
    }
    return [];
  };

  const destinations: Collection<DestinationRecord, DestinationInput, DestinationUpdate> =
    createCollection({
      ...base,
      name: 'destinations',
      input: destinationInputSchema,
      update: destinationUpdateSchema,
      searchText: (d: DestinationRecord) => `${d.name} ${d.slug} ${d.summary}`,
      sorts: {
        name: byName,
        updatedAt: byUpdated,
        popularity: (a, b) => a.popularity - b.popularity,
      },
      defaultSort: 'name',
      matches: (d, f) =>
        (!f.regionId || d.regionId === f.regionId) &&
        (!f.difficulty || d.difficulty === f.difficulty),
      check: (d, id) => [
        ...(state.siteSettings.regions.some((r) => r.id === d.regionId)
          ? []
          : [missing('regionId')]),
        ...referenceRouteProblems(d.referenceRouteId, id),
        ...imageProblems('coverImage', d.coverImage),
        ...d.gallery.flatMap((g, i) => imageProblems(`gallery.${i}`, g)),
      ],
      unpublishedDependencies: (d) => {
        const route = d.referenceRouteId ? routes.find(d.referenceRouteId) : undefined;
        return route && route.status !== 'published' ? ['referenceRouteId'] : [];
      },
      isReferenced: (d) =>
        packages.values().some((p) => p.destinationId === d.id) ||
        routes.values().some((r) => r.destinationId === d.id),
      hasPublishedDependants: (d) =>
        packages.values().some((p) => p.destinationId === d.id && p.status === 'published'),
    });

  const guides: Collection<GuideRecord, GuideInput, GuideUpdate> = createCollection({
    ...base,
    name: 'guides',
    input: guideInputSchema,
    update: guideUpdateSchema,
    searchText: (g: GuideRecord) => `${g.name} ${g.slug} ${g.bio}`,
    sorts: {
      name: byName,
      updatedAt: byUpdated,
      experience: (a, b) => b.yearsExperience - a.yearsExperience,
    },
    defaultSort: 'name',
    matches: (g, f) => !f.availability || g.availability === f.availability,
    check: (g) => [
      ...g.destinationIds.flatMap((id, i) =>
        destinations.find(id) ? [] : [missing(`destinationIds.${i}`)],
      ),
      ...imageProblems('photo', g.photo),
    ],
    isReferenced: (g) => packages.values().some((p) => p.guideIds.includes(g.id)),
    hasPublishedDependants: (g) =>
      packages.values().some((p) => p.guideIds.includes(g.id) && p.status === 'published'),
  });

  const packages: Collection<PackageRecord, PackageInput, PackageUpdate> = createCollection({
    ...base,
    name: 'packages',
    input: packageInputSchema,
    update: packageUpdateSchema,
    searchText: (p: PackageRecord) => `${p.title} ${p.slug}`,
    sorts: {
      title: byTitle,
      updatedAt: byUpdated,
      duration: (a, b) => a.durationDays - b.durationDays,
    },
    defaultSort: 'title',
    matches: (p, f) => !f.destinationId || p.destinationId === f.destinationId,
    check: (p) => {
      const route = routes.find(p.routeId);
      return [
        ...(destinations.find(p.destinationId) ? [] : [missing('destinationId')]),
        ...(!route
          ? [missing('routeId')]
          : route.destinationId !== p.destinationId
            ? [{ path: 'routeId', code: 'mismatch', message: 'Choose a route of this destination' }]
            : []),
        ...p.guideIds.flatMap((id, i) => (guides.find(id) ? [] : [missing(`guideIds.${i}`)])),
        ...imageProblems('coverImage', p.coverImage),
      ];
    },
    unpublishedDependencies: (p) => [
      ...(destinations.find(p.destinationId)?.status === 'published' ? [] : ['destinationId']),
      ...(routes.find(p.routeId)?.status === 'published' ? [] : ['routeId']),
      ...p.guideIds.flatMap((id, i) =>
        guides.find(id)?.status === 'published' ? [] : [`guideIds.${i}`],
      ),
    ],
  });

  const pages: Collection<PageRecord, PageInput, PageUpdate> = createCollection({
    ...base,
    name: 'pages',
    input: pageInputSchema,
    update: pageUpdateSchema,
    searchText: (p: PageRecord) => `${p.title} ${p.slug}`,
    sorts: { title: byTitle, updatedAt: byUpdated },
    defaultSort: 'title',
  });

  const faqs: Collection<FaqRecord, FaqInput, FaqUpdate> = createCollection({
    ...base,
    name: 'faqs',
    input: faqInputSchema,
    update: faqUpdateSchema,
    searchText: (f: FaqRecord) => `${f.question} ${f.answer}`,
    sorts: { position: byFaqPosition, updatedAt: byUpdated },
    defaultSort: 'position',
    matches: (f, q) =>
      (!q.category || f.category === q.category) && (!q.scope || f.scope.type === q.scope),
    check: (f) =>
      (f.scope.type === 'destination' && !destinations.find(f.scope.destinationId)) ||
      (f.scope.type === 'package' && !packages.find(f.scope.packageId))
        ? [missing('scope')]
        : [],
  });

  const testimonials: Collection<TestimonialRecord, TestimonialInput, TestimonialUpdate> =
    createCollection({
      ...base,
      name: 'testimonials',
      input: testimonialInputSchema,
      update: testimonialUpdateSchema,
      searchText: (t: TestimonialRecord) => `${t.authorName} ${t.quote}`,
      sorts: { tripMonth: (a, b) => b.tripMonth.localeCompare(a.tripMonth), updatedAt: byUpdated },
      defaultSort: 'tripMonth',
      check: (t, id) => [
        // Consent can never be taken off a testimonial visitors can see.
        ...(id && !t.consent && testimonials.find(id)?.status === 'published'
          ? [
              {
                path: 'consent',
                code: 'required',
                message: 'A published testimonial keeps its consent. Unpublish it first.',
              },
            ]
          : []),
        ...(t.destinationId && !destinations.find(t.destinationId)
          ? [missing('destinationId')]
          : []),
        ...(t.packageId && !packages.find(t.packageId) ? [missing('packageId')] : []),
        ...imageProblems('photo', t.photo),
      ],
      unpublishedDependencies: (t) => (t.consent ? [] : ['consent']),
    });

  function imageProblems(path: string, ref: ImageRef | null): FieldError[] {
    return ref && !state.media.has(ref.mediaId) ? [missing(`${path}.mediaId`)] : [];
  }

  // ---------------------------------------------------------------- derived values

  const departuresOf = (packageId: string): DepartureRecord[] =>
    [...state.departures.values()]
      .filter((d) => d.packageId === packageId)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));

  const publishedPackagesOf = (destinationId: string) =>
    packages.values().filter((p) => p.destinationId === destinationId && p.status === 'published');

  function fromPrice(destinationId: string): Money | null {
    return pickFromPrice(publishedPackagesOf(destinationId).map((p) => p.pricePerPerson));
  }

  const decorateDestination = (d: DestinationRecord): AdminDestination => ({
    ...d,
    fromPrice: fromPrice(d.id),
    packageCount: packages.values().filter((p) => p.destinationId === d.id).length,
    bookingCount: 0,
  });
  const decorateRoute = (r: RouteRecord): AdminRoute => ({ ...r, durationDays: r.days.length });
  const decoratePackage = (p: PackageRecord): AdminPackage => ({
    ...p,
    nextDepartureDate:
      departuresOf(p.id).find((d) => d.status === 'open' && d.startDate > today())?.startDate ??
      null,
    bookingCount: 0,
  });

  // ---------------------------------------------------------------- departures

  const toAdminDeparture = (d: DepartureRecord): AdminDeparture => ({
    ...structuredClone(d),
    seatsLeft: Math.max(0, d.seatsTotal - d.seatsBooked - d.seatsHeld),
  });

  function departureOr404(id: string): DepartureRecord {
    const d = state.departures.get(id);
    if (!d) throw new BackendError(404, 'not_found');
    return d;
  }

  /** A new or moved date must be after today and not already a date of the package. */
  function checkDepartureDate(packageId: string, startDate: string, selfId: string | null) {
    if (startDate <= today()) {
      throw new BackendError(422, 'validation', {
        fields: [{ path: 'startDate', code: 'past', message: 'Choose a date after today' }],
      });
    }
    if (departuresOf(packageId).some((d) => d.startDate === startDate && d.id !== selfId)) {
      throw new BackendError(422, 'validation', {
        fields: [
          { path: 'startDate', code: 'taken', message: 'This package already has this date' },
        ],
      });
    }
  }

  // ---------------------------------------------------------------- admin API

  type Guard = (token: string) => { actor: string };

  function crud<Item extends Meta, Admin, In, Up>(
    guard: Guard,
    collection: Collection<Item, In, Up>,
    decorate: (item: Item) => Admin,
  ): ContentCrud<Admin, In, Up> {
    const toQuery = ({ filters, ...rest }: AdminListQuery) => ({
      ...rest,
      ...(filters ? { filters } : {}),
    });
    return {
      async list(token, query) {
        guard(token);
        const page = collection.list(toQuery(query));
        return { ...page, items: page.items.map(decorate) };
      },
      async get(token, id) {
        guard(token);
        return decorate(collection.get(id));
      },
      async create(token, input) {
        return decorate(collection.create(input, guard(token).actor));
      },
      async update(token, id, input) {
        return decorate(collection.update(id, input, guard(token).actor));
      },
      async remove(token, id) {
        guard(token);
        collection.remove(id);
      },
      async transition(token, id, action, version) {
        return decorate(collection.transition(id, action, guard(token).actor, version));
      },
    };
  }

  const same = <T>(x: T) => x;

  function adminApi(guard: Guard): Omit<AdminContentApi, 'media'> {
    return {
      destinations: crud(guard, destinations, decorateDestination),
      routes: crud(guard, routes, decorateRoute),
      guides: crud(guard, guides, same),
      packages: crud(guard, packages, decoratePackage),
      pages: crud(guard, pages, same),
      faqs: {
        ...crud(guard, faqs, same),
        async order(token, order) {
          const { actor } = guard(token);
          const { items } = parseOr422(faqOrderSchema, order);
          const current = items.map((x) => faqs.get(x.id));
          const stale = current.find((f, i) => f.version !== items[i]?.version);
          if (stale) throw new BackendError(409, 'version_conflict', { current: stale });
          const at = now().toISOString();
          current.forEach((f, position) =>
            faqs.insert({
              ...f,
              position,
              version: f.version + 1,
              updatedAt: at,
              updatedBy: actor,
            }),
          );
        },
      },
      testimonials: crud(guard, testimonials, same),
      departures: {
        async list(token, packageId) {
          guard(token);
          packages.get(packageId);
          return departuresOf(packageId).map(toAdminDeparture);
        },
        async create(token, packageId, input) {
          guard(token);
          packages.get(packageId);
          const data = parseOr422(departureInputSchema, input);
          checkDepartureDate(packageId, data.startDate, null);
          const record: DepartureRecord = {
            id: newId(),
            packageId,
            startDate: data.startDate,
            seatsTotal: data.seatsTotal,
            seatsHeld: 0,
            seatsBooked: 0,
            status: data.status,
            version: 1,
          };
          state.departures.set(record.id, record);
          return toAdminDeparture(record);
        },
        async update(token, id, input) {
          guard(token);
          const current = departureOr404(id);
          const data = parseOr422(departureUpdateSchema, input);
          if (data.version !== current.version) {
            throw new BackendError(409, 'version_conflict', { current: toAdminDeparture(current) });
          }
          if (current.status === 'cancelled' && data.status !== 'cancelled') {
            throw new BackendError(409, 'invalid_state');
          }
          if (data.startDate !== current.startDate) {
            if (current.seatsBooked + current.seatsHeld > 0) {
              throw new BackendError(422, 'validation', {
                fields: [
                  {
                    path: 'startDate',
                    code: 'has_bookings',
                    message: 'People have booked this date',
                  },
                ],
              });
            }
            checkDepartureDate(current.packageId, data.startDate, id);
          }
          if (data.seatsTotal < current.seatsBooked + current.seatsHeld) {
            throw new BackendError(422, 'validation', {
              fields: [
                {
                  path: 'seatsTotal',
                  code: 'below_booked',
                  message: 'Fewer than the seats booked',
                },
              ],
            });
          }
          const next: DepartureRecord = {
            ...current,
            startDate: data.startDate,
            seatsTotal: data.seatsTotal,
            status: data.status,
            version: current.version + 1,
          };
          state.departures.set(id, next);
          return toAdminDeparture(next);
        },
        async remove(token, id) {
          guard(token);
          const current = departureOr404(id);
          if (current.seatsBooked + current.seatsHeld > 0) throw new BackendError(409, 'in_use');
          state.departures.delete(id);
        },
      },
      siteSettings: {
        async get(token) {
          guard(token);
          return structuredClone(state.siteSettings);
        },
        async put(token, input) {
          const { actor } = guard(token);
          const data = parseOr422(siteSettingsUpdateSchema, input);
          if (data.version !== state.siteSettings.version) {
            throw new BackendError(409, 'version_conflict', {
              current: structuredClone(state.siteSettings),
            });
          }
          const regionIds = new Set(data.regions.map((r) => r.id));
          if (destinations.values().some((d) => !regionIds.has(d.regionId))) {
            throw new BackendError(409, 'in_use', {
              fields: [
                {
                  path: 'regions',
                  code: 'in_use',
                  message: 'A destination still uses a removed region',
                },
              ],
            });
          }
          const { version, ...rest } = data;
          state.siteSettings = {
            ...rest,
            version: version + 1,
            updatedAt: now().toISOString(),
            updatedBy: actor,
          };
          return structuredClone(state.siteSettings);
        },
      },
      homepage: {
        async get(token) {
          guard(token);
          return structuredClone([...state.homepage].sort((a, b) => a.position - b.position));
        },
        async updateSection(token, type, input) {
          const { actor } = guard(token);
          const { version, data } = parseOr422(homepageSectionUpdateSchema, input);
          const index = state.homepage.findIndex((s) => s.type === type);
          const current = state.homepage[index];
          if (!current) throw new BackendError(404, 'not_found');
          if (version !== current.version) {
            throw new BackendError(409, 'version_conflict', { current: structuredClone(current) });
          }
          const section = parseOr422(homepageSectionInputSchema, { type, data });
          if (section.type === 'hero') {
            const problems = imageProblems('data.image', section.data.image);
            if (problems.length > 0)
              throw new BackendError(422, 'validation', { fields: problems });
          }
          const next: AdminHomepageSection = {
            ...section,
            position: current.position,
            visible: current.visible,
            version: version + 1,
            updatedAt: now().toISOString(),
            updatedBy: actor,
          };
          state.homepage[index] = next;
          return structuredClone(next);
        },
        async order(token, input) {
          const { actor } = guard(token);
          const { sections } = parseOr422(homepageOrderRequestSchema, input);
          // Built on what the owner saw: one stale section refuses the whole order.
          const stale = sections.some(
            (o) => state.homepage.find((s) => s.type === o.type)?.version !== o.version,
          );
          if (stale) {
            throw new BackendError(409, 'version_conflict', {
              current: structuredClone([...state.homepage].sort((a, b) => a.position - b.position)),
            });
          }
          const at = now().toISOString();
          state.homepage = state.homepage.map((s) => {
            const position = sections.findIndex((o) => o.type === s.type);
            const visible = sections[position]?.visible ?? s.visible;
            return {
              ...s,
              position,
              visible,
              version: s.version + 1,
              updatedAt: at,
              updatedBy: actor,
            };
          });
        },
      },
    };
  }

  return {
    collections: { destinations, routes, guides, packages, pages, faqs, testimonials },
    departuresOf,
    fromPrice,
    adminApi,
  };
}

export type MockContent = ReturnType<typeof createContent>;
