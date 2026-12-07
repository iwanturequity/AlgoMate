'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { dateIST, relative, useAdminData } from '@/lib/admin';
import { Avatar, ErrorBox, Spinner } from '@/components/ui';
import { Badge, PageHeader } from './parts';

export interface UserRow {
  id: string;
  email: string | null;
  display_name: string | null;
  is_guest: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  banned_until: string | null;
  paid_status: string | null;
  paid_until: string | null;
  cancel_at_period_end: boolean;
  comp_lifetime: boolean | null;
  comp_expires_at: string | null;
  has_paid: boolean;
  has_comp: boolean;
  is_admin: boolean;
  matches_used: number;
}

const FILTERS = [
  ['all', 'All'],
  ['pro', 'Pro'],
  ['paid', 'Paid'],
  ['comp', 'Complimentary'],
  ['free', 'Free'],
  ['guest', 'Guests'],
  ['suspended', 'Suspended'],
] as const;

export function PlanBadge({ u }: { u: Pick<UserRow, 'has_paid' | 'has_comp' | 'comp_lifetime' | 'is_guest' | 'cancel_at_period_end'> }) {
  if (u.has_paid) return <Badge tone="amber">Pro · paid{u.cancel_at_period_end ? ' (ending)' : ''}</Badge>;
  if (u.has_comp) return <Badge tone="violet">{u.comp_lifetime ? 'Pro · lifetime' : 'Pro · complimentary'}</Badge>;
  if (u.is_guest) return <Badge>Guest</Badge>;
  return <Badge tone="brand">Free</Badge>;
}

export function AdminUsers() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [debounced, setDebounced] = useState(q);
  const filter = params.get('filter') ?? 'all';
  const page = Math.max(1, Number(params.get('page')) || 1);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const setParam = (next: Record<string, string | null>) => {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === '' || (k === 'filter' && v === 'all') || (k === 'page' && v === '1')) sp.delete(k);
      else sp.set(k, v);
    }
    router.replace(`/admin/users${sp.toString() ? `?${sp}` : ''}`);
  };

  useEffect(() => {
    if ((params.get('q') ?? '') !== debounced) setParam({ q: debounced, page: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const { data, error, loading, reload } = useAdminData<{ total: number; rows: UserRow[]; page: number; pageSize: number }>(
    `/api/admin/users?q=${encodeURIComponent(params.get('q') ?? '')}&filter=${filter}&page=${page}`,
  );
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div>
      <PageHeader title="Users" subtitle={data ? `${data.total.toLocaleString('en-IN')} account${data.total === 1 ? '' : 's'} found` : 'Search by email or name'} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative block w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input className="input pl-9" placeholder="Search email, name or user ID" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        </label>
        <div className="flex flex-wrap gap-1 rounded-xl border border-ink-700 bg-ink-900/80 p-1">
          {FILTERS.map(([k, label]) => (
            <button
              key={k}
              onClick={() => setParam({ filter: k, page: null })}
              className={`relative rounded-lg px-3 py-1.5 text-xs font-medium transition ${filter === k ? 'text-white' : 'text-slate-400 hover:text-white'}`}
            >
              {filter === k && <motion.span layoutId="users-filter" className="absolute inset-0 rounded-lg bg-ink-700" />}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        {loading && <Spinner />}
      </div>

      {error && <ErrorBox onRetry={() => void reload()}>{error}</ErrorBox>}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-ink-700 text-left text-[11px] uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Free matches used</th>
                <th className="px-4 py-3 font-medium">Joined</th>
                <th className="px-4 py-3 font-medium">Last sign-in</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {!data &&
                !error &&
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-ink-700/60">
                    <td colSpan={6} className="px-4 py-3">
                      <div className="h-8 animate-pulse rounded-lg bg-ink-800/70" />
                    </td>
                  </tr>
                ))}
              {data?.rows.map((u, i) => {
                const banned = !!u.banned_until && new Date(u.banned_until).getTime() > Date.now();
                return (
                  <motion.tr
                    key={u.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.015 }}
                    onClick={() => router.push(`/admin/users/${u.id}`)}
                    className="cursor-pointer border-b border-ink-700/60 transition hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-2.5">
                      <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                        <Avatar id={u.id} name={u.display_name || u.email || 'Guest'} size={32} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 truncate font-medium text-slate-100">
                            {u.display_name || (u.is_guest ? 'Guest' : u.email?.split('@')[0])}
                            {u.is_admin && <Badge tone="green">Admin</Badge>}
                          </div>
                          <div className="truncate text-xs text-slate-500">{u.email ?? 'No email (guest)'}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">
                      <PlanBadge u={u} />
                    </td>
                    <td className="px-4 py-2.5 text-slate-300">
                      {u.has_paid || u.has_comp ? <span className="text-slate-500">Unlimited</span> : `${Math.min(u.matches_used, 7)} / 7`}
                    </td>
                    <td className="px-4 py-2.5 text-slate-400">{dateIST(u.created_at)}</td>
                    <td className="px-4 py-2.5 text-slate-400">{relative(u.last_sign_in_at)}</td>
                    <td className="px-4 py-2.5">{banned ? <Badge tone="rose">Suspended</Badge> : <Badge tone="green">Active</Badge>}</td>
                  </motion.tr>
                );
              })}
              {data && data.rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                    No users match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {data && pages > 1 && (
          <div className="flex items-center justify-between border-t border-ink-700 px-4 py-3 text-xs text-slate-400">
            <span>
              Page {page} of {pages}
            </span>
            <div className="flex gap-2">
              <button className="btn-secondary btn-sm" disabled={page <= 1} onClick={() => setParam({ page: String(page - 1) })}>
                <ChevronLeft className="h-3.5 w-3.5" /> Previous
              </button>
              <button className="btn-secondary btn-sm" disabled={page >= pages} onClick={() => setParam({ page: String(page + 1) })}>
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
