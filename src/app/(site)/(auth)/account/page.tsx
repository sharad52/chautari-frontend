import type { Metadata } from 'next';
import { logoutAction } from '@/app/(site)/(auth)/actions';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { getDictionary } from '@/i18n';
import { countryName } from '@/lib/countries';
import { requireVisitor } from '@/server/session/visitor';

const t = getDictionary('en').account;

export const metadata: Metadata = {
  title: t.metaTitle,
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const { visitor } = await requireVisitor('/account');
  const firstName = visitor.fullName.trim().split(/\s+/)[0] ?? visitor.fullName;
  const rows = [
    { label: t.email, value: visitor.email },
    { label: t.phone, value: visitor.phone },
    { label: t.country, value: countryName(visitor.country) },
  ];

  return (
    <AuthShell
      eyebrow={t.eyebrow}
      title={t.title(firstName)}
      lead={t.lead}
      notice={visitor.emailVerifiedAt ? undefined : t.emailNotConfirmed}
    >
      <section aria-labelledby="account-bookings" className="mb-8 flex flex-col gap-3">
        <h2 id="account-bookings" className="font-display text-2xl font-semibold text-stone-900">
          {t.bookings}
        </h2>
        <p className="text-stone-700">{t.bookingsBody}</p>
        <div>
          <ButtonLink href="/account/bookings" label={t.bookings} />
        </div>
      </section>
      <h2 className="font-display text-2xl font-semibold text-stone-900">{t.details}</h2>
      <dl className="mt-4 divide-y divide-stone-200">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:gap-4">
            <dt className="text-stone-700 sm:w-32">{row.label}</dt>
            <dd className="font-semibold break-words text-stone-900">{row.value}</dd>
          </div>
        ))}
      </dl>
      <form action={logoutAction} className="mt-8">
        <Button type="submit" variant="secondary" size="lg" label={t.logout} />
      </form>
    </AuthShell>
  );
}
