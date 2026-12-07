import index from '@/public/problems/index.json';
import { SiteFooter } from '@/components/SiteFooter';
import { Hero } from '@/components/landing/Hero';
import { TopicMarquee } from '@/components/landing/TopicMarquee';
import { Showcase } from '@/components/landing/Showcase';
import { Features } from '@/components/landing/Features';
import { Steps } from '@/components/landing/Steps';
import { Plans } from '@/components/landing/Plans';
import { FinalCta } from '@/components/landing/FinalCta';

type IndexEntry = { topics?: string[] };
const PROBLEMS = index as IndexEntry[];
const PROBLEM_COUNT = PROBLEMS.length;

// The most common topics in the problem set, with real counts
const TOPICS = (() => {
  const counts = new Map<string, number>();
  for (const p of PROBLEMS) for (const t of p.topics ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([name, count]) => ({ name, count }));
})();

export default function Home() {
  return (
    <main className="flex-1 overflow-x-clip">
      <Hero problemCount={PROBLEM_COUNT} />
      <TopicMarquee topics={TOPICS} />
      <Showcase />
      <Features problemCount={PROBLEM_COUNT} />
      <Steps />
      <Plans />
      <FinalCta />
      <SiteFooter />
    </main>
  );
}
