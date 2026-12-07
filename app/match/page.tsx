import type { Metadata } from 'next';
import { RequireAuth } from '@/components/AuthGate';
import { MatchFinder } from '@/components/MatchFinder';

export const metadata: Metadata = {
  title: 'Find a partner',
  description: 'Get paired with another developer to solve a DSA problem together, with video, chat and a shared editor.',
};

export default function MatchPage() {
  return (
    <RequireAuth
      preferAccount
      title="Find a coding partner"
      reason="Matchmaking needs a free account. Your first 7 matches are free."
      guestNote="Guests can practise solo and invite a friend with a link, but cannot use matchmaking."
    >
      <MatchFinder />
    </RequireAuth>
  );
}
