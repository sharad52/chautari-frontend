import 'server-only';
import { getDictionary } from '@/i18n';
import {
  changedFields,
  emptyDestinationForm,
  NEW_DESTINATION_CARRY,
  parseDestinationForm,
  toFormValues,
  type DestinationCarry,
  type DestinationFormValues,
} from '@/lib/admin/destination-form';
import type { ContentFormState, ContentStatusState } from '@/lib/admin/content-state';
import {
  adminDestinationSchema,
  type AdminDestination,
  type DestinationInput,
} from '@/lib/schemas';
import { getApi, type BackendError } from '@/server/api';
import * as content from './content-actions';
import { carryOf } from './destinations';

const l = getDictionary('en').admin.destinations;

export type DestinationFormState = ContentFormState<DestinationFormValues>;
export type DestinationStatusState = ContentStatusState;

/** The public pages a destination change can affect. */
export function publicPathsFor(slugs: Iterable<string>): string[] {
  return [
    '/',
    '/destinations',
    '/sitemap.xml',
    ...[...new Set(slugs)].map((s) => `/destinations/${s}`),
  ];
}

export const destinationModule: content.ContentModule<
  DestinationFormValues,
  DestinationInput,
  AdminDestination,
  DestinationCarry
> = {
  listPath: '/admin/destinations',
  store: () => content.storeOf(getApi().admin.destinations),
  parse: parseDestinationForm,
  carryOf,
  newCarry: NEW_DESTINATION_CARRY,
  emptyValues: emptyDestinationForm,
  toFormValues,
  changed: changedFields,
  parseStored: (raw) => adminDestinationSchema.safeParse(raw).data ?? null,
  publicPaths: (saved, previous) =>
    publicPathsFor([saved.slug, ...(previous ? [previous.slug] : [])]),
  messages: { ...l.errors, conflictTitle: l.conflict.title },
};

export const saveErrorState = (
  err: BackendError,
  values: DestinationFormValues,
  latest?: unknown,
): DestinationFormState => content.saveErrorState(destinationModule, err, values, latest);

export const statusErrorMessage = (err: BackendError): string =>
  content.statusErrorMessage(err, destinationModule.messages);

export const deleteErrorState = (err: BackendError, at: number): DestinationStatusState =>
  content.deleteErrorState(err, destinationModule.messages, at);
