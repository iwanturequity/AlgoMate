'use client';
import { motion } from 'framer-motion';
import { CheckCircle2, CircleHelp, Code2, Database, ExternalLink, Mail, Radio, RefreshCw, Timer, Users, XCircle, AlertTriangle } from 'lucide-react';
import { num, relative, useAdminData } from '@/lib/admin';
import { ErrorBox, Spinner } from '@/components/ui';
import { PageHeader, Section, StatCard } from './parts';

interface StatusData {
  checkedAt: number;
  usage: {
    waiting_now: number;
    rooms_last_hour: number;
    rooms_24h: number;
    matches_24h: number;
    active_rooms: number;
    submissions_24h: number;
    judge_errors_24h: number;
    runs_1h: number;
    runs_24h: number;
    signins_24h: number;
    signups_24h: number;
    db_bytes: number;
    expiring_grants_7d: number;
    ending_paid_7d: number;
  };
  checks: { name: string; state: 'ok' | 'down' | 'warn' | 'unknown'; ms?: number; detail: string; link?: string }[];
}

const STATE = {
  ok: { icon: CheckCircle2, cls: 'text-emerald-300', ring: 'shadow-[0_0_16px_rgba(52,211,153,0.6)] bg-emerald-400', label: 'Working' },
  warn: { icon: AlertTriangle, cls: 'text-amber-300', ring: 'shadow-[0_0_16px_rgba(251,191,36,0.6)] bg-amber-300', label: 'Check' },
  down: { icon: XCircle, cls: 'text-rose-300', ring: 'shadow-[0_0_16px_rgba(251,113,133,0.6)] bg-rose-400', label: 'Down' },
  unknown: { icon: CircleHelp, cls: 'text-slate-400', ring: 'bg-slate-500', label: 'Not checked' },
} as const;

const DB_LIMIT = 500 * 1024 * 1024; // Supabase free plan

export function AdminStatus() {
  const { data, error, loading, reload } = useAdminData<StatusData>('/api/admin/status');
  const u = data?.usage;
  const dbPct = u ? Math.min(100, (u.db_bytes / DB_LIMIT) * 100) : 0;
  const errRate = u && u.submissions_24h ? Math.round((u.judge_errors_24h / u.submissions_24h) * 100) : 0;

  return (
    <div>
      <PageHeader
        title="Service status"
        subtitle={data ? `Checked ${relative(data.checkedAt)}` : 'Live usage and the services AlgoMate depends on'}
        action={
          <button className="btn-secondary btn-sm" onClick={() => void reload()}>
            {loading ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />} Check again
          </button>
        }
      />
      {error && <ErrorBox onRetry={() => void reload()}>{error}</ErrorBox>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Waiting for a match" value={u?.waiting_now} icon={<Users className="h-4 w-4" />} tone="brand" hint="Right now" />
        <StatCard label="Active rooms" value={u?.active_rooms} icon={<Radio className="h-4 w-4" />} tone="green" delay={0.03} hint="Editor or chat used in last 15 min" />
        <StatCard label="Rooms created" value={u?.rooms_24h} icon={<Timer className="h-4 w-4" />} tone="sky" delay={0.06} hint={u ? `${u.rooms_last_hour} in the last hour · ${u.matches_24h} matches (24 h)` : undefined} />
        <StatCard label="Code runs" value={u?.runs_24h} icon={<Code2 className="h-4 w-4" />} tone="violet" delay={0.09} hint={u ? `${u.runs_1h} in the last hour (24 h total)` : undefined} />
        <StatCard
          label="Judge errors"
          value={u?.judge_errors_24h}
          icon={<AlertTriangle className="h-4 w-4" />}
          tone="rose"
          delay={0.12}
          hint={u ? `${errRate}% of ${num(u.submissions_24h)} submissions (24 h)` : undefined}
        />
        <StatCard label="Sign-ins" value={u?.signins_24h} icon={<Mail className="h-4 w-4" />} tone="amber" delay={0.15} hint={u ? `${u.signups_24h} new accounts (24 h)` : undefined} />
        <StatCard label="Pro ending in 7 days" value={u ? u.ending_paid_7d + u.expiring_grants_7d : undefined} icon={<Timer className="h-4 w-4" />} tone="amber" delay={0.18} hint={u ? `${u.ending_paid_7d} paid · ${u.expiring_grants_7d} complimentary` : undefined} />
        <StatCard label="Database size" value={u ? u.db_bytes / (1024 * 1024) : undefined} format={(n) => `${n.toFixed(1)} MB`} icon={<Database className="h-4 w-4" />} tone="sky" delay={0.21} hint={u ? `${dbPct.toFixed(1)}% of the 500 MB free plan` : undefined} />
      </div>

      <Section className="mt-6" title="Services" subtitle="Each one is checked from the server when you open this page">
        <ul className="grid gap-3 md:grid-cols-2">
          {(data?.checks ?? []).map((c, i) => {
            const s = STATE[c.state];
            const Icon = s.icon;
            return (
              <motion.li
                key={c.name}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-start gap-3 rounded-2xl border border-ink-700 bg-ink-900/50 p-4"
              >
                <span className="relative mt-1 flex h-2.5 w-2.5">
                  {c.state === 'ok' && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />}
                  <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${s.ring}`} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-white">{c.name}</span>
                    <span className={`flex items-center gap-1 text-xs ${s.cls}`}>
                      <Icon className="h-3.5 w-3.5" /> {s.label}
                      {typeof c.ms === 'number' && <span className="text-slate-500"> · {c.ms} ms</span>}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-400">{c.detail}</p>
                  {c.link && (
                    <a href={c.link} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-brand-300 hover:underline">
                      Open dashboard <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </motion.li>
            );
          })}
          {!data && !error && Array.from({ length: 6 }).map((_, i) => <li key={i} className="h-24 animate-pulse rounded-2xl bg-ink-800/60" />)}
        </ul>
      </Section>
    </div>
  );
}
