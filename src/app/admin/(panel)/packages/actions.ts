'use server';

import type { ContentStatusState } from '@/lib/admin/content-state';
import type { DepartureState } from '@/lib/admin/departure-form';
import { runDelete, runSave, runStatusChange } from '@/server/admin/content-actions';
import {
  runCancelDeparture,
  runDeleteDeparture,
  runSaveDeparture,
} from '@/server/admin/departures';
import { packageModule, type PackageFormState } from '@/server/admin/packages';

/* Packages: /admin/packages… (auth-and-admin.md §9). Checks and their order: content-actions.ts and departures.ts. */

export async function savePackage(
  _prev: PackageFormState,
  form: FormData,
): Promise<PackageFormState> {
  return runSave(packageModule, form);
}

export async function changePackageStatus(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runStatusChange(packageModule, form);
}

export async function deletePackage(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runDelete(packageModule, form);
}

export async function saveDeparture(
  _prev: DepartureState,
  form: FormData,
): Promise<DepartureState> {
  return runSaveDeparture(form);
}

export async function cancelDeparture(
  _prev: DepartureState,
  form: FormData,
): Promise<DepartureState> {
  return runCancelDeparture(form);
}

export async function deleteDeparture(
  _prev: DepartureState,
  form: FormData,
): Promise<DepartureState> {
  return runDeleteDeparture(form);
}
