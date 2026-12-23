import type { Metadata } from 'next';
import { connection } from 'next/server';
import { FaqList } from '@/components/faqs/FaqList';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDictionary } from '@/i18n';
import { faqCategorySchema } from '@/lib/schemas';
import { listPublicFaqs } from '@/server/public/faqs';

const t = getDictionary('en');

export const metadata: Metadata = {
  title: t.faqs.metaTitle,
  description: t.faqs.metaDescription,
  alternates: { canonical: '/faqs' },
};

export default async function FaqsPage() {
  // Rendered per request: the FAQs live in the backend, which the build cannot reach.
  await connection();
  const faqs = await listPublicFaqs({ scope: 'general' });
  const groups = faqCategorySchema.options
    .map((c) => ({ category: c, items: faqs.filter((f) => f.category === c) }))
    .filter((g) => g.items.length > 0);
  return (
    <>
      <PageHeader
        title={t.faqs.title}
        lead={<p>{t.faqs.lead}</p>}
        breadcrumbs={{
          label: t.breadcrumbs.label,
          items: [{ label: t.breadcrumbs.home, href: '/' }, { label: t.faqs.title }],
        }}
      />
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-10 sm:px-6 sm:py-14">
        {groups.length === 0 ? (
          <EmptyState
            title={t.faqs.emptyTitle}
            description={t.faqs.emptyBody}
            actions={<ButtonLink href="/contact" label={t.faqs.contact} />}
          />
        ) : (
          groups.map((g) => (
            <section key={g.category} aria-labelledby={`faq-${g.category}`} className="max-w-3xl">
              <h2
                id={`faq-${g.category}`}
                className="font-display text-2xl font-semibold sm:text-3xl"
              >
                {t.faqs.categories[g.category]}
              </h2>
              <FaqList faqs={g.items} className="mt-4" />
            </section>
          ))
        )}
      </div>
    </>
  );
}
