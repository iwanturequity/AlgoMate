'use client';
import { useEffect, useMemo, useState } from 'react';
import { Search, Shuffle } from 'lucide-react';
import { loadProblemIndex, type Difficulty, type ProblemSummary } from '@/lib/problems';
import { DifficultyBadge, Modal, Spinner } from './ui';

export type PickResult = { slug: string } | { random: Difficulty | 'any' };

export function ProblemPicker({ open, onClose, onPick, current, busy }: { open: boolean; onClose: () => void; onPick: (p: PickResult) => void; current?: string; busy?: boolean }) {
  const [all, setAll] = useState<ProblemSummary[]>([]);
  const [q, setQ] = useState('');
  const [diff, setDiff] = useState<Difficulty | 'all'>('all');
  useEffect(() => {
    if (open) loadProblemIndex().then(setAll).catch(() => {});
  }, [open]);
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return all
      .filter((p) => (diff === 'all' || p.difficulty === diff) && (!n || p.title.toLowerCase().includes(n) || p.topics.some((t) => t.toLowerCase().includes(n))))
      .slice(0, 200);
  }, [all, q, diff]);

  return (
    <Modal open={open} onClose={onClose} title="Change problem" wide>
      <div className="flex flex-wrap gap-2">
        {(['any', 'easy', 'medium', 'hard'] as const).map((d) => (
          <button key={d} className="btn-secondary btn-sm" disabled={busy} onClick={() => onPick({ random: d })}>
            <Shuffle className="h-3.5 w-3.5" /> Random {d === 'any' ? '' : d}
          </button>
        ))}
        {busy && <Spinner className="ml-1 h-4 w-4 self-center" />}
      </div>
      <div className="mt-4 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input autoFocus className="input pl-9" placeholder="Search problems" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input w-auto" value={diff} onChange={(e) => setDiff(e.target.value as Difficulty | 'all')} aria-label="Difficulty">
          <option value="all">All</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </div>
      <ul className="mt-3 max-h-[50vh] divide-y divide-ink-700/70 overflow-y-auto rounded-lg border border-ink-700">
        {list.map((p) => (
          <li key={p.slug}>
            <button
              disabled={busy || p.slug === current}
              onClick={() => onPick({ slug: p.slug })}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-ink-800 disabled:opacity-50"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-slate-100">
                  {p.title} {p.slug === current && <span className="text-xs text-slate-500">(current)</span>}
                </span>
                <span className="block truncate text-xs text-slate-500">{p.topics.join(' · ')}</span>
              </span>
              <DifficultyBadge difficulty={p.difficulty} />
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-500">No problems found</li>}
      </ul>
    </Modal>
  );
}
