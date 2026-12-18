import Link from 'next/link';
import { BrandMark } from '@/components/brand/BrandMark';
import { PrayerFlags } from '@/components/brand/PrayerFlags';
import { Wordmark } from '@/components/brand/Wordmark';
import { HimalayaMotif } from '@/components/ui/HimalayaMotif';
import type { Dictionary } from '@/i18n';
import { getLookupItem, getSectionItems } from './navItems';

export type FooterProps = {
  t: Dictionary;
  navId: string;
};

export function Footer({ t, navId }: FooterProps) {
  const items = [...getSectionItems(t), getLookupItem(t)];
  const year = new Date().getFullYear();
  const linkClass =
    'inline-flex min-h-11 items-center rounded-control text-pipal-100 underline-offset-4 hover:text-marigold-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-400';

  return (
    <footer className="relative isolate mt-auto overflow-hidden bg-pipal-900 text-stone-50">
      <PrayerFlags />
      <HimalayaMotif className="absolute -right-16 -bottom-20 -z-10 size-96 text-pipal-800" />
      <div className="mx-auto grid max-w-6xl gap-12 px-4 pt-16 pb-12 sm:px-6 md:grid-cols-[1.6fr_1fr]">
        <div>
          <p className="flex items-center gap-3">
            <BrandMark className="size-14" />
            <Wordmark t={t} inverse className="text-xl sm:text-3xl" />
          </p>
          <p className="mt-5 max-w-md text-lg text-pipal-100">{t.footer.about}</p>
          <p className="mt-6 max-w-md rounded-card border border-pipal-800 bg-pipal-800/60 px-4 py-3 text-sm text-pipal-100">
            {t.footer.sampleNotice}
          </p>
        </div>

        <nav id={navId} aria-label={t.footer.navLabel} className="scroll-mt-24">
          <p className="text-sm font-semibold tracking-[0.18em] text-marigold-400 uppercase">
            {t.footer.explore}
          </p>
          <ul className="mt-3 flex flex-col">
            <li>
              <Link href="/" className={linkClass}>
                {t.breadcrumbs.home}
              </Link>
            </li>
            {items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={linkClass}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-pipal-800">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-5 text-sm text-pipal-100 sm:flex-row sm:justify-between sm:px-6">
          <p>{t.footer.copyright(year)}</p>
          <p>{t.footer.mapCredit}</p>
        </div>
      </div>
    </footer>
  );
}
