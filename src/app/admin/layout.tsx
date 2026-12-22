import type { Metadata } from 'next';
import { getDictionary } from '@/i18n';

const t = getDictionary('en');

// Proxy also sends X-Robots-Tag: noindex and Cache-Control: no-store for /admin.
export const metadata: Metadata = {
  title: { template: t.admin.titleTemplate('%s'), default: t.admin.area },
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return children;
}
