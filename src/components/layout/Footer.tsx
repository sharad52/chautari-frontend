import Link from 'next/link';
import { BrandMark } from '@/components/brand/BrandMark';
import { PrayerFlags } from '@/components/brand/PrayerFlags';
import { Wordmark } from '@/components/brand/Wordmark';
import { SocialLinks } from '@/components/contact/SocialLinks';
import { HimalayaMotif } from '@/components/ui/HimalayaMotif';
import { Icon } from '@/components/ui/Icon';
import type { Dictionary } from '@/i18n';
import { isHttpsUrl, isInternalPath } from '@/lib/schemas';
import type { PublicSettingsDto } from '@/lib/site-settings';
import { getLookupItem, getSectionItems } from './navItems';

export type FooterProps = {
  t: Dictionary;
  navId: string;
  settings: PublicSettingsDto;
};

/** Links from the settings pass the same check again here before they become links. */
const isSafeFooterHref = (href: string) => isHttpsUrl(href) || isInternalPath(href);

export function Footer({ t, navId, settings }: FooterProps) {
  const own = settings.footerLinks.filter((l) => isSafeFooterHref(l.href));
  // No links set (or the backend was unreachable): the site's own sections.
  const items =
    own.length > 0
      ? own.map((l) => ({ label: l.label, href: l.href }))
      : [{ label: t.breadcrumbs.home, href: '/' }, ...getSectionItems(t), getLookupItem(t)];
  const year = new Date().getFullYear();
  const linkClass =
    'inline-flex min-h-11 items-center rounded-control text-stone-50 underline-offset-4 hover:text-marigold-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-400 motion-safe:transition-colors';

  return (
    <footer className="relative isolate mt-auto overflow-hidden bg-pipal-900 text-stone-50">
      <PrayerFlags />
      <HimalayaMotif className="absolute -right-16 -bottom-16 -z-10 hidden size-80 text-pipal-800 md:block" />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 py-12 sm:py-section md:grid-cols-[1.2fr_1fr] md:gap-16">
          <div>
            <p className="flex items-center gap-3">
              <BrandMark className="size-12" />
              <Wordmark t={t} inverse className="text-xl sm:text-2xl" />
            </p>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-pipal-100">
              {settings.footerAbout}
            </p>
            <SocialLinks t={t} links={settings.social} variant="icons" className="mt-6" />
          </div>

          <nav id={navId} aria-label={t.footer.navLabel} className="scroll-mt-24">
            <p className="font-display text-xl font-semibold">{t.footer.explore}</p>
            <ul className="mt-2 grid grid-cols-2 gap-x-6">
              {items.map((item) => (
                <li key={`${item.href}-${item.label}`}>
                  {isInternalPath(item.href) ? (
                    <Link href={item.href} className={linkClass}>
                      {item.label}
                    </Link>
                  ) : (
                    <a href={item.href} rel="noopener" className={linkClass}>
                      {item.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="grid gap-4 border-t border-pipal-700 py-6 text-sm text-pipal-100">
          {settings.notice ? (
            <p className="flex max-w-prose gap-2.5">
              <Icon name="info" className="mt-0.5 size-4 text-marigold-400" />
              {settings.notice}
            </p>
          ) : null}
          <div className="flex flex-col gap-1 sm:flex-row sm:gap-6">
            <p>{t.footer.copyright(year)}</p>
            <p>{t.footer.mapCredit}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
