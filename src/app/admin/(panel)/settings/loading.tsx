import { DataTableSkeleton } from '@/components/admin/DataTable';
import { getDictionary } from '@/i18n';

export default function Loading() {
  return <DataTableSkeleton label={getDictionary('en').loading.label} />;
}
