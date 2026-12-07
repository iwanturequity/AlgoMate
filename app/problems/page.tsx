import type { Metadata } from 'next';
import { ProblemList } from '@/components/ProblemList';

export const metadata: Metadata = {
  title: 'Problems',
  description: 'Browse 340+ DSA interview problems by topic and difficulty. Solve them alone or with a partner.',
};

export default function ProblemsPage() {
  return <ProblemList />;
}
