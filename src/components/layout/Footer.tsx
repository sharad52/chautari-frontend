import Link from 'next/link';
import { ChautariMotif } from '@/components/ui/ChautariMotif';
import type { Dictionary } from '@/i18n';
import { getNavItems } from './navItems';

export type FooterProps = {
  t: Dictionary;
  navId: string;
};

export function Footer({ t, navId }: FooterProps) {
  const items = getNavItems(t);
  const year = new Date().getFullYear();
  const linkClass =
    'inline-flex min-h-11 items-center rounded-control underline-offset-4 hover:text-marigold-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-400';

  return (
    <footer className="mt-auto bg-stone-900 text-stone-50">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[2fr_1fr]">
        <div>
          <p className="flex items-center gap-2 font-display text-2xl font-semibold">
            <ChautariMotif className="size-8 text-marigold-400" />
            {t.site.name}
          </p>
          <p className="mt-4 max-w-prose text-stone-200">{t.footer.about}</p>
          <p className="mt-4 max-w-prose text-sm text-stone-200">{t.footer.sampleNotice}</p>
        </div>

        <nav id={navId} aria-label={t.footer.navLabel} className="scroll-mt-4">
          <ul className="flex flex-col">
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
      <div className="border-t border-stone-700">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-sm text-stone-200 sm:flex-row sm:justify-between sm:px-6">
          <p>{t.footer.copyright(year)}</p>
          <p>{t.footer.mapCredit}</p>
        </div>
      </div>
    </footer>
  );
}
