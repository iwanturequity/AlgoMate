import type { Metadata } from 'next';
import { AdminUserDetail } from '@/components/admin/UserDetail';

export const metadata: Metadata = { title: 'User' };

export default function AdminUserPage({ params }: { params: { id: string } }) {
  return <AdminUserDetail id={params.id} />;
}
