import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RequireAuth } from '@/components/AuthGate';
import { RoomWorkspace } from '@/components/RoomWorkspace';
import { PageLoader } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Coding session',
  robots: { index: false },
};

export default function RoomPage({ params }: { params: { id: string } }) {
  const id = decodeURIComponent(params.id).slice(0, 40);
  return (
    <RequireAuth title="Join the coding session" reason="Enter a name so your partner knows who you are. No email needed.">
      <Suspense fallback={<PageLoader label="Joining the room…" />}>
        <RoomWorkspace roomId={id} />
      </Suspense>
    </RequireAuth>
  );
}
