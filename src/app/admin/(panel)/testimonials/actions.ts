'use server';

import type { ContentStatusState } from '@/lib/admin/content-state';
import { runDelete, runSave, runStatusChange } from '@/server/admin/content-actions';
import { testimonialModule, type TestimonialFormState } from '@/server/admin/testimonials';

/* Testimonials: /admin/testimonials… (auth-and-admin.md §9). Checks and their order: content-actions.ts. */

export async function saveTestimonial(
  _prev: TestimonialFormState,
  form: FormData,
): Promise<TestimonialFormState> {
  return runSave(testimonialModule, form);
}

export async function changeTestimonialStatus(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runStatusChange(testimonialModule, form);
}

export async function deleteTestimonial(
  _prev: ContentStatusState,
  form: FormData,
): Promise<ContentStatusState> {
  return runDelete(testimonialModule, form);
}
