import type { Metadata } from 'next';
import { RequireAuth } from '@/components/AuthGate';
import { Dashboard } from '@/components/Dashboard';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardPage() {
  return (
    <RequireAuth title="Sign in to see your progress">
      <Dashboard />
    </RequireAuth>
  );
}
