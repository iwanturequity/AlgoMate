import type { Metadata } from 'next';
import { AdminStatus } from '@/components/admin/StatusPage';

export const metadata: Metadata = { title: 'Service status' };

export default function AdminStatusPage() {
  return <AdminStatus />;
}
