'use server';

import type { SectionFormState } from '@/lib/admin/homepage-form';
import {
  runSaveHomepageOrder,
  runSaveSection,
  type HomepageOrderState,
} from '@/server/admin/homepage';

/* Homepage: /admin/homepage… (auth-and-admin.md §9). Checks and their order: homepage.ts. */

export async function saveHomepageOrder(
  _prev: HomepageOrderState,
  form: FormData,
): Promise<HomepageOrderState> {
  return runSaveHomepageOrder(form);
}

export async function saveSection(
  _prev: SectionFormState,
  form: FormData,
): Promise<SectionFormState> {
  return runSaveSection(form);
}
