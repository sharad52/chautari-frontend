import './globals.css'; // first: it declares the cascade-layer order

import type { Metadata } from 'next';
import { Fraunces, Source_Sans_3 } from 'next/font/google';
import { Providers } from '@/components/layout/Providers';
import { env } from '@/lib/env';
import { getSiteSettings } from '@/server/public/settings';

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

/** The name and default search text come from the site settings the owner edits. */
export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: s.defaultSeo.title, template: `%s · ${s.siteName}` },
    description: s.defaultSeo.description,
    applicationName: s.siteName,
    openGraph: { type: 'website', siteName: s.siteName, locale: 'en' },
  };
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // Browser extensions (LocatorJS, password managers, dark-mode tools) add
    // attributes to <html> before React loads. suppressHydrationWarning ignores
    // attribute differences on this one element only; everything inside it is
    // still checked.
    <html lang="en" className={`${heading.variable} ${body.variable}`} suppressHydrationWarning>
      <body>
        <Providers>
          {/* Each frame brings its own skip link and main area: SiteFrame, AdminAuthFrame, AdminShell. */}
          {children}
        </Providers>
      </body>
    </html>
  );
}
