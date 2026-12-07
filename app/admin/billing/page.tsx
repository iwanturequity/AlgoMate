import type { Metadata } from 'next';
import { AdminBilling } from '@/components/admin/BillingPage';

export const metadata: Metadata = { title: 'Billing' };

export default function AdminBillingPage() {
  return <AdminBilling />;
}
