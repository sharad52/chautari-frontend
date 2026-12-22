'use server';

import { runDelete, runSave, runStatusChange } from '@/server/admin/content-actions';
import {
  destinationModule,
  type DestinationFormState,
  type DestinationStatusState,
} from '@/server/admin/destination-save';

/*
 * Destinations: POST, PATCH, publish/unpublish/archive and DELETE
 * /admin/destinations (docs/architecture/auth-and-admin.md §9). The steps and
 * their order live in content-actions.ts: Origin, ids, superadmin session,
 * Zod on every field, backend, revalidation.
 */

export async function saveDestination(
  _prev: DestinationFormState,
  form: FormData,
): Promise<DestinationFormState> {
  return runSave(destinationModule, form);
}

export async function changeDestinationStatus(
  _prev: DestinationStatusState,
  form: FormData,
): Promise<DestinationStatusState> {
  return runStatusChange(destinationModule, form);
}

export async function deleteDestination(
  _prev: DestinationStatusState,
  form: FormData,
): Promise<DestinationStatusState> {
  return runDelete(destinationModule, form);
}
