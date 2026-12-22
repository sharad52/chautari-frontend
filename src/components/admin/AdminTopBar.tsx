import { adminLogoutAction } from '@/app/admin/actions';
import { BrandMark } from '@/components/brand/BrandMark';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';

/** The admin header: brand, who is signed in, log out. The shell phase adds navigation. */
export function AdminTopBar({ name }: { name: string }) {
  const t = getDictionary('en');
  return (
    <header className="border-b border-stone-200 bg-stone-25">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <p className="flex min-w-0 items-center gap-3 font-semibold text-stone-900">
          <BrandMark className="size-9 shrink-0 ring-1 ring-stone-300" />
          <span className="truncate">{t.admin.area}</span>
        </p>
        <div className="flex items-center gap-3">
          <p className="hidden text-sm text-stone-700 sm:block">
            {t.admin.session.signedInAs(name)}
          </p>
          <form action={adminLogoutAction}>
            <Button type="submit" variant="secondary" size="sm" label={t.admin.session.logout} />
          </form>
        </div>
      </div>
    </header>
  );
}
