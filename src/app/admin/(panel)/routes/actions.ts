'use server';

import type { ContentStatusState } from '@/lib/admin/content-state';
import { runDelete, runSave, runStatusChange } from '@/server/admin/content-actions';
import { routeModule, type RouteFormState } from '@/server/admin/routes';

/* Routes: /admin/routes… (auth-and-admin.md §9). Checks and their order: content-actions.ts. */

export async function saveRoute(_prev: RouteFormState, form: FormData): Promise<RouteFormState> {
  return runSave(routeModule, form);
}

export async function changeRouteStatus(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runStatusChange(routeModule, form);
}

export async function deleteRoute(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runDelete(routeModule, form);
}
