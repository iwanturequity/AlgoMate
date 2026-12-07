import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminUsers } from '@/components/admin/Users';
import { PageLoader } from '@/components/ui';

export const metadata: Metadata = { title: 'Users' };

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminUsers />
    </Suspense>
  );
}
