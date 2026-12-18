import { ButtonLink } from '@/components/ui/ButtonLink';
import { PhotoPlaceholder } from '@/components/ui/PhotoPlaceholder';
import { getDictionary } from '@/i18n';

// Phase 1 home: the shell and design tokens in use. Search, popular destinations
// and regions arrive in phase 6, once the API layer and data exist.
export default function HomePage() {
  const t = getDictionary('en');
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-2">
      <div>
        <h1 className="font-display text-4xl font-semibold sm:text-5xl">{t.home.title}</h1>
        <p className="mt-4 max-w-prose text-lg text-stone-700">{t.home.lead}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/destinations" size="lg">
            {t.home.browseDestinations}
          </ButtonLink>
          <ButtonLink href="/guides" size="lg" variant="secondary">
            {t.home.meetGuides}
          </ButtonLink>
        </div>
        <p className="mt-6 text-sm text-stone-700">{t.home.comingSoon}</p>
      </div>
      <PhotoPlaceholder label={t.site.tagline} ratio="card" />
    </section>
  );
}
