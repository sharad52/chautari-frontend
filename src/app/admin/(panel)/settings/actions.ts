'use server';

import type { SettingsFormState } from '@/lib/admin/settings-form';
import { runSaveSettings } from '@/server/admin/settings';

/* Site settings: /admin/settings (auth-and-admin.md §9). Checks and their order: settings.ts. */

export async function saveSettings(
  _prev: SettingsFormState,
  form: FormData,
): Promise<SettingsFormState> {
  return runSaveSettings(form);
}
