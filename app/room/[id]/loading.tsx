import { PageLoader } from '@/components/ui';

// Shown instantly while the room page loads, so clicking into a room never looks frozen
export default function Loading() {
  return <PageLoader label="Opening the room…" />;
}
