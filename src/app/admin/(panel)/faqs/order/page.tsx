import type { Metadata } from 'next';
import { AdminField } from '@/components/admin/AdminField';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { FaqOrderEditor } from '@/components/admin/faqs/FaqOrderEditor';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { controlStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import { scopeKey } from '@/lib/admin/faq-form';
import { loadFaqOrder } from '@/server/admin/faqs';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.faqs.order;

export const metadata: Metadata = { title: l.title };

export default async function FaqOrderPage({ searchParams }: PageProps<'/admin/faqs/order'>) {
  const { accessToken } = await requireSuperadmin('/admin/faqs/order');
  const raw = (await searchParams).scope;
  const header = <AdminPageHeader title={l.title} description={l.description} />;
  let data: Awaited<ReturnType<typeof loadFaqOrder>>;
  try {
    data = await loadFaqOrder(accessToken, typeof raw === 'string' ? raw : undefined);
  } catch {
    return (
      <div className="flex flex-col gap-8">
        {header}
        <ErrorState title={getDictionary('en').admin.faqs.loadError} />
      </div>
    );
  }
  const key = scopeKey(data.scope);
  const { destinations, packages } = data.places;
  const placeName =
    [...destinations, ...packages].find((p) => key.endsWith(p.id))?.name ?? l.everywhere;
  return (
    <div className="flex flex-col gap-8">
      {header}
      <form method="get" className="flex flex-wrap items-end gap-3">
        <AdminField id="faq-order-place" label={l.place} className="min-w-64 flex-1 sm:flex-none">
          <select id="faq-order-place" name="scope" defaultValue={key} className={controlStyles}>
            <option value="general">{l.everywhere}</option>
            {destinations.length > 0 ? (
              <optgroup label={l.destinationGroup}>
                {destinations.map((d) => (
                  <option key={d.id} value={`destination:${d.id}`}>
                    {d.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
            {packages.length > 0 ? (
              <optgroup label={l.packageGroup}>
                {packages.map((p) => (
                  <option key={p.id} value={`package:${p.id}`}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        </AdminField>
        <Button type="submit" variant="secondary" label={l.show} />
      </form>
      <FaqOrderEditor key={key} scope={key} placeName={placeName} items={data.items} />
    </div>
  );
}
