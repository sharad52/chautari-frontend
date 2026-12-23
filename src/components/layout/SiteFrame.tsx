import type { ReactNode } from 'react';
import { getDictionary } from '@/i18n';
import { getSiteSettings } from '@/server/public/settings';
import { Footer } from './Footer';
import { Header } from './Header';
import { SkipLink } from './SkipLink';

const FOOTER_NAV_ID = 'footer-nav';

/** The public site's header, main and footer. The admin area has its own frame. */
export async function SiteFrame({ children }: { children: ReactNode }) {
  const t = getDictionary('en');
  const settings = await getSiteSettings();
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink label={t.a11y.skipToContent} />
      <Header t={t} footerNavId={FOOTER_NAV_ID} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer t={t} navId={FOOTER_NAV_ID} settings={settings} />
    </div>
  );
}
