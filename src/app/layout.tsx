import './globals.css'; // first: it declares the cascade-layer order

import type { Metadata } from 'next';
import { Fraunces, Source_Sans_3 } from 'next/font/google';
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
          {/* Every frame (public site, admin) has a <main id="main">. */}
          <SkipLink label={t.a11y.skipToContent} />
          {children}
        </Providers>
      </body>
    </html>
  );
}
