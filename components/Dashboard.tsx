'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Code2, Pencil, Trophy, Users, Video } from 'lucide-react';
import { displayName, useAuth } from '@/lib/auth';
import { errorText, supabase } from '@/lib/supabase';
import { loadProblemIndex, type ProblemSummary } from '@/lib/problems';
import { VERDICT_LABEL, type Verdict } from '@/lib/api';
import { langLabel } from '@/lib/languages';
import { timeAgo } from '@/lib/format';
import { useMatchAccess } from '@/lib/billing';
import { preloadEditor } from '@/lib/editor-preload';
import { PlanCard } from './Billing';
import { Avatar, DifficultyBadge, EmptyState, ErrorBox, PageLoader, Spinner } from './ui';

interface Stats {
  solved: number;
  solved_easy: number;
  solved_medium: number;
  solved_hard: number;
  submissions: number;
  accepted: number;
  sessions: number;
  partners: number;
}

interface RoomItem {
  room_id: string;
  joined_at: string;
  rooms: { id: string; mode: string; problem_slug: string; status: string; created_at: string } | null;
}

interface SubItem {
  id: number;
  problem_slug: string;
  verdict: Verdict;
  language: string;
  passed: number;
  total: number;
  created_at: string;
}

export function Dashboard() {
  const { user, profile, isGuest, updateName } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [subs, setSubs] = useState<SubItem[]>([]);
  const [index, setIndex] = useState<ProblemSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const { access, reload: reloadAccess } = useMatchAccess(!!user && !isGuest);
  useEffect(() => preloadEditor(), []);

  const load = useCallback(async () => {
    if (!user) return;
    setError(null);
    const sb = supabase();
    const [s, r, sub] = await Promise.all([
      sb.rpc('get_my_stats'),
      sb
        .from('room_participants')
        .select('room_id, joined_at, rooms(id, mode, problem_slug, status, created_at)')
        .eq('user_id', user.id)
        .order('joined_at', { ascending: false })
        .limit(8),
      sb
        .from('submissions')
        .select('id, problem_slug, verdict, language, passed, total, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10),
    ]);
    if (s.error) {
      setError(errorText(s.error, 'Could not load your stats.'));
      return;
    }
    setStats(s.data as Stats);
    setRooms((r.data ?? []) as unknown as RoomItem[]);
    setSubs((sub.data ?? []) as SubItem[]);
  }, [user]);

  useEffect(() => {
    void load();
    loadProblemIndex().then(setIndex).catch(() => {});
  }, [load]);

  const titles = useMemo(() => new Map(index.map((p) => [p.slug, p])), [index]);
  const totals = useMemo(() => {
    const t = { easy: 0, medium: 0, hard: 0 };
    for (const p of index) t[p.difficulty]++;
    return t;
  }, [index]);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 py-16">
        <ErrorBox onRetry={load}>{error}</ErrorBox>
      </div>
    );
  }
  if (!stats || !user) return <PageLoader label="Loading your dashboard…" />;

  const nameShown = displayName(profile, user);
  const acceptance = stats.submissions ? Math.round((stats.accepted / stats.submissions) * 100) : 0;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar id={user.id} name={nameShown} size={52} />
          <div>
            {editing ? (
              <form
                className="flex items-center gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!name.trim()) return;
                  setSaving(true);
                  try {
                    await updateName(name);
                    setEditing(false);
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                <input autoFocus className="input h-9 w-56" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
                <button className="btn-primary btn-sm" disabled={saving}>
                  {saving ? <Spinner className="h-3.5 w-3.5" /> : 'Save'}
                </button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(false)}>
                  Cancel
                </button>
              </form>
            ) : (
              <h1 className="flex items-center gap-2 text-2xl font-semibold text-white">
                Hi, {nameShown}
                <button
                  className="text-slate-500 hover:text-white"
                  title="Change your name"
                  onClick={() => {
                    setName(nameShown);
                    setEditing(true);
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </h1>
            )}
            <p className="mt-0.5 text-sm text-slate-400">
              {isGuest ? (
                <>
                  Guest account: progress is saved in this browser, and matchmaking is off.{' '}
                  <Link href="/login?upgrade=1" className="text-brand-300 hover:underline">
                    Add an email to keep it and get 7 free matches
                  </Link>
                </>
              ) : (
                'Keep the streak going. Pair up or practice solo.'
              )}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href="/problems" className="btn-secondary">
            <Code2 className="h-4 w-4" /> Practice solo
          </Link>
          <Link href="/match" className="btn-primary">
            <Users className="h-4 w-4" /> Find a partner
          </Link>
        </div>
      </div>

      {access && (
        <div className="mt-6">
          <PlanCard access={access} onChange={() => void reloadAccess(true)} />
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<Trophy className="h-4 w-4" />} label="Problems solved" value={stats.solved} sub={index.length ? `of ${index.length}` : undefined} />
        <StatCard icon={<CheckCircle2 className="h-4 w-4" />} label="Acceptance" value={`${acceptance}%`} sub={`${stats.accepted} / ${stats.submissions} submissions`} />
        <StatCard icon={<Video className="h-4 w-4" />} label="Sessions" value={stats.sessions} sub="rooms joined" />
        <StatCard icon={<Users className="h-4 w-4" />} label="Partners" value={stats.partners} sub="people you coded with" />
      </div>

      <div className="mt-4 card p-5">
        <div className="text-sm font-medium text-slate-200">Progress by difficulty</div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Progress label="Easy" color="bg-emerald-400" done={stats.solved_easy} total={totals.easy} />
          <Progress label="Medium" color="bg-amber-400" done={stats.solved_medium} total={totals.medium} />
          <Progress label="Hard" color="bg-rose-400" done={stats.solved_hard} total={totals.hard} />
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="border-b border-ink-700 px-5 py-3 text-sm font-medium text-slate-200">Recent sessions</div>
          {rooms.length === 0 ? (
            <EmptyState title="No sessions yet">
              <Link href="/match" className="text-brand-300 hover:underline">
                Find a partner
              </Link>{' '}
              to start your first one.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-ink-700/70">
              {rooms.map((r) => {
                const p = r.rooms ? titles.get(r.rooms.problem_slug) : undefined;
                return (
                  <li key={r.room_id}>
                    <Link href={`/room/${r.room_id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-ink-800/60">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-slate-100">{p?.title ?? r.rooms?.problem_slug ?? 'Room'}</span>
                        <span className="text-xs text-slate-500">
                          {r.rooms?.mode === 'match' ? 'Matched' : 'Private'} · {timeAgo(r.joined_at)}
                          {r.rooms?.status === 'ended' ? ' · ended' : ''}
                        </span>
                      </span>
                      {p && <DifficultyBadge difficulty={p.difficulty} />}
                      <ArrowRight className="h-4 w-4 text-slate-500" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section className="card overflow-hidden">
          <div className="border-b border-ink-700 px-5 py-3 text-sm font-medium text-slate-200">Recent submissions</div>
          {subs.length === 0 ? (
            <EmptyState title="No submissions yet">Solve a problem and press Submit to see it here.</EmptyState>
          ) : (
            <ul className="divide-y divide-ink-700/70">
              {subs.map((s) => (
                <li key={s.id}>
                  <Link href={`/problems/${s.problem_slug}`} className="flex items-center gap-3 px-5 py-3 hover:bg-ink-800/60">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-slate-100">{titles.get(s.problem_slug)?.title ?? s.problem_slug}</span>
                      <span className="text-xs text-slate-500">
                        {langLabel(s.language)} · {timeAgo(s.created_at)}
                      </span>
                    </span>
                    <span className={`text-xs font-medium ${s.verdict === 'accepted' ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {VERDICT_LABEL[s.verdict] ?? s.verdict}
                      {s.verdict !== 'accepted' && s.total ? ` (${s.passed}/${s.total})` : ''}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

function StatCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: number | string; sub?: string }) {
  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-400">
        <span className="text-brand-300">{icon}</span> {label}
      </div>
      <div className="mt-2 text-3xl font-semibold tabular-nums text-white">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function Progress({ label, color, done, total }: { label: string; color: string; done: number; total: number }) {
  const pct = total ? Math.min(100, (done / total) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-slate-300">{label}</span>
        <span className="tabular-nums text-slate-400">
          {done} / {total || '–'}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-700">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
