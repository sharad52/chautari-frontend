import './globals.css'; // first: it declares the cascade-layer order

import type { Metadata } from 'next';
import { Fraunces, Source_Sans_3 } from 'next/font/google';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Providers } from '@/components/layout/Providers';
import { SkipLink } from '@/components/layout/SkipLink';
import { defaultLocale, getDictionary } from '@/i18n';
import { env } from '@/lib/env';

// Both are variable fonts: one file each covers every weight we use.
// Fraunces: a soft, high-contrast display serif with an optical-size axis.
const heading = Fraunces({
  subsets: ['latin'],
  variable: '--font-heading',
  display: 'swap',
});

const body = Source_Sans_3({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

const t = getDictionary(defaultLocale);
const FOOTER_NAV_ID = 'footer-nav';

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: {
    default: `${t.site.name}: ${t.site.tagline}`,
    template: `%s · ${t.site.name}`,
  },
  description: t.site.description,
  applicationName: t.site.name,
  openGraph: {
    type: 'website',
    siteName: t.site.name,
    locale: 'en',
  },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable}`}>
      <body>
        <Providers>
          <div className="flex min-h-dvh flex-col">
            <SkipLink label={t.a11y.skipToContent} />
            <Header t={t} footerNavId={FOOTER_NAV_ID} />
            <main id="main" className="flex-1">
              {children}
            </main>
            <Footer t={t} navId={FOOTER_NAV_ID} />
          </div>
        </Providers>
      </body>
    </html>
  );
}
