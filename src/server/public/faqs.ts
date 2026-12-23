import 'server-only';
import type { PublicFaq } from '@/lib/schemas';
import { slugSchema } from '@/lib/schemas';
import { getApi } from '@/server/api';

export type FaqDto = Pick<PublicFaq, 'id' | 'question' | 'answer' | 'category'>;

/**
 * Published FAQs of one place, in the owner's order. A page section is
 * optional, so an outage there hides the section instead of failing the page.
 */
export async function listPublicFaqs(
  place: { scope: 'general' } | { scope: 'destination' | 'package'; slug: string },
  { quiet = false }: { quiet?: boolean } = {},
): Promise<FaqDto[]> {
  if (place.scope !== 'general' && !slugSchema.safeParse(place.slug).success) return [];
  try {
    const faqs = await getApi().public.listFaqs(place);
    return faqs.map((f) => ({
      id: f.id,
      question: f.question,
      answer: f.answer,
      category: f.category,
    }));
  } catch (e) {
    if (quiet) return [];
    throw e;
  }
}
