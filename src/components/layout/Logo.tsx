import Link from 'next/link';
import { BrandMark } from '@/components/brand/BrandMark';
import { Wordmark } from '@/components/brand/Wordmark';
import type { Dictionary } from '@/i18n';

export function Logo({ t }: { t: Dictionary }) {
  return (
    <Link
      href="/"
      aria-label={t.a11y.homeLink}
      className="inline-flex min-h-11 items-center gap-2 rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 sm:gap-2.5"
    >
      <BrandMark className="size-10 ring-1 ring-stone-300 sm:size-11" />
      <Wordmark t={t} className="text-[0.95rem] max-xs:hidden sm:text-xl" />
    </Link>
  );
}
