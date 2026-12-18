import type { Metadata } from 'next';
import { SeasonTable, seasonOrder } from '@/components/destinations/SeasonTable';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';

const t = getDictionary('en');
const l = t.whenToGo;

export const metadata: Metadata = {
  title: l.metaTitle,
  description: l.metaDescription,
  alternates: { canonical: '/when-to-go' },
};

export default async function WhenToGoPage() {
  const destinations = await getApi().listDestinations();
  return (
    <>
      <PageHeader
        eyebrow={l.eyebrow}
        title={l.title}
        lead={l.lead}
        breadcrumbs={{
          label: t.breadcrumbs.label,
          items: [{ label: t.breadcrumbs.home, href: '/' }, { label: l.title }],
        }}
      />
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <section aria-labelledby="seasons-title">
          <SectionHeader id="seasons-title" title={l.seasonsTitle} />
          <ul className="mt-8 grid gap-5 sm:grid-cols-2">
            {seasonOrder.map((s) => (
              <li key={s}>
                <Card className="h-full">
                  <p className="flex items-center gap-2 text-sm font-semibold text-pipal-700">
                    <Icon name="calendar" className="size-4" />
                    {l.seasons[s].months}
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-semibold">{l.seasons[s].name}</h3>
                  <p className="mt-3 text-stone-700">{l.seasons[s].body}</p>
                </Card>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="by-trek-title" className="mt-16">
          <SectionHeader id="by-trek-title" title={l.table.title} lead={l.table.lead} />
          <div className="mt-8">
            <SeasonTable destinations={destinations} t={t} />
          </div>
          <ButtonLink
            href="/packages"
            size="lg"
            label={l.cta}
            endContent={<Icon name="arrowRight" className="size-5" />}
            className="mt-8"
          />
        </section>
      </div>
    </>
  );
}
