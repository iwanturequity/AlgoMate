'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Search, Shuffle } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { loadProblemIndex, type Difficulty, type ProblemSummary } from '@/lib/problems';
import { errorText, supabase } from '@/lib/supabase';
import { preloadEditor } from '@/lib/editor-preload';
import { DifficultyBadge, EmptyState, ErrorBox, PageLoader } from './ui';

type Status = 'all' | 'solved' | 'unsolved';

export function ProblemList() {
  const router = useRouter();
  const { user } = useAuth();
  const [all, setAll] = useState<ProblemSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [diff, setDiff] = useState<Difficulty | 'all'>('all');
  const [topic, setTopic] = useState('all');
  const [status, setStatus] = useState<Status>('all');
  const [solved, setSolved] = useState<Set<string>>(new Set());

  const load = useCallback(() => {
    setError(null);
    loadProblemIndex()
      .then(setAll)
      .catch((e) => setError(errorText(e)));
  }, []);
  useEffect(load, [load]);
  // Most visits here end in the editor: fetch it in the background
  useEffect(() => preloadEditor(), []);

  useEffect(() => {
    // remember filters in the URL-less way: restore from session storage
    try {
      const saved = JSON.parse(sessionStorage.getItem('algomate:filters') || '{}');
      if (saved.q) setQ(saved.q);
      if (saved.diff) setDiff(saved.diff);
      if (saved.topic) setTopic(saved.topic);
      if (saved.status) setStatus(saved.status);
    } catch {
      // ignore
    }
  }, []);
  useEffect(() => {
    sessionStorage.setItem('algomate:filters', JSON.stringify({ q, diff, topic, status }));
  }, [q, diff, topic, status]);

  useEffect(() => {
    if (!user) {
      setSolved(new Set());
      return;
    }
    supabase()
      .from('submissions')
      .select('problem_slug')
      .eq('user_id', user.id)
      .eq('verdict', 'accepted')
      .limit(2000)
      .then(({ data }) => setSolved(new Set((data ?? []).map((r) => r.problem_slug as string))));
  }, [user]);

  const topics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of all ?? []) for (const t of p.topics) counts.set(t, (counts.get(t) ?? 0) + 1);
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [all]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (all ?? []).filter(
      (p) =>
        (diff === 'all' || p.difficulty === diff) &&
        (topic === 'all' || p.topics.includes(topic)) &&
        (status === 'all' || (status === 'solved' ? solved.has(p.slug) : !solved.has(p.slug))) &&
        (!needle || p.title.toLowerCase().includes(needle) || p.topics.some((t) => t.toLowerCase().includes(needle))),
    );
  }, [all, q, diff, topic, status, solved]);

  const counts = useMemo(() => {
    const c = { easy: 0, medium: 0, hard: 0 };
    for (const p of all ?? []) c[p.difficulty]++;
    return c;
  }, [all]);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 py-16">
        <ErrorBox onRetry={load}>{error}</ErrorBox>
      </div>
    );
  }
  if (!all) return <PageLoader label="Loading problems…" />;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Problems</h1>
          <p className="mt-1 text-sm text-slate-400">
            {all.length} problems · <span className="text-emerald-300">{counts.easy} easy</span> ·{' '}
            <span className="text-amber-300">{counts.medium} medium</span> · <span className="text-rose-300">{counts.hard} hard</span>
            {user && solved.size > 0 && <> · you solved {solved.size}</>}
          </p>
        </div>
        <button
          className="btn-secondary btn-sm px-3"
          disabled={!filtered.length}
          onClick={() => {
            const p = filtered[Math.floor(Math.random() * filtered.length)];
            if (p) router.push(`/problems/${p.slug}`);
          }}
        >
          <Shuffle className="h-4 w-4" /> Random problem
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input className="input pl-9" placeholder="Search by title or topic" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input w-auto" value={diff} onChange={(e) => setDiff(e.target.value as Difficulty | 'all')} aria-label="Difficulty">
          <option value="all">All difficulties</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
        <select className="input w-auto max-w-[220px]" value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic">
          <option value="all">All topics</option>
          {topics.map(([t, n]) => (
            <option key={t} value={t}>
              {t} ({n})
            </option>
          ))}
        </select>
        {user && (
          <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value as Status)} aria-label="Status">
            <option value="all">Any status</option>
            <option value="solved">Solved</option>
            <option value="unsolved">Not solved</option>
          </select>
        )}
      </div>

      <div className="card mt-4 overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState title="No problems match your filters">Try a different search or clear the filters.</EmptyState>
        ) : (
          <ul className="divide-y divide-ink-700/70">
            {filtered.map((p) => (
              <li key={p.slug}>
                <Link href={`/problems/${p.slug}`} className="flex items-center gap-4 px-4 py-3 transition hover:bg-ink-800/60">
                  <span className="w-5 shrink-0">{solved.has(p.slug) && <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-label="Solved" />}</span>
                  <span className="w-10 shrink-0 text-sm tabular-nums text-slate-500">{p.position + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-100">{p.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">{p.topics.join(' · ')}</span>
                  </span>
                  <DifficultyBadge difficulty={p.difficulty} className="shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
