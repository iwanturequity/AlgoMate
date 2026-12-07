import type { Metadata } from 'next';
import { RequireAuth } from '@/components/AuthGate';
import { MatchFinder } from '@/components/MatchFinder';

export const metadata: Metadata = {
  title: 'Find a partner',
  description: 'Get paired with another developer to solve a DSA problem together, with video, chat and a shared editor.',
};

export default function MatchPage() {
  return (
    <RequireAuth title="Find a coding partner" reason="Pick a name and we will pair you with someone right away. No email needed.">
      <MatchFinder />
    </RequireAuth>
  );
}
