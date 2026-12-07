'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CalendarClock,
  Crown,
  Gift,
  Landmark,
  RefreshCw,
  Repeat,
  Search,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { PRO_PRICE_INR } from '@/lib/billing';
import { dateIST, inr, num, rangeFor, rangeQuery, relative, useAdminData, waitText, ymdIST, type RangeKey } from '@/lib/admin';
import { ErrorBox, Spinner } from '@/components/ui';
import { Badge, BarChart, CountUp, Funnel, Notice, PageHeader, RangePicker, Section, StatCard, TiltCard } from './parts';

interface Overview {
  users_total: number;
  accounts_total: number;
  guests_total: number;
  signups: number;
  guests_new: number;
  active_users: number;
  matches: number;
  private_rooms: number;
  avg_wait_seconds: number | null;
  wait_samples: number;
  submissions: number;
  accepted: number;
  paid_active: number;
  paid_renewing: number;
  comp_active: number;
  comp_lifetime: number;
  pro_total: number;
  cancellations: number;
  failed_renewals: number;
  funnel: { accounts: number; matched_once: number; reached_limit: number; opened_checkout: number; paid: number };
  series: { day: string; signups: number; matches: number }[];
  recent_signups: { id: string; email: string | null; created_at: string; display_name: string | null }[];
}

interface Earnings {
  configured: boolean;
  mode: 'live' | 'test' | 'unknown';
  fetchedAt?: number;
  bucket?: 'day' | 'month';
  totals?: { collected: number; refunds: number; fees: number; tax: number; chargebacks: number; net: number; payments: number; failed: number };
  allTime?: { collected: number; net: number };
  payouts?: { settled: number; settledAllTime: number; pendingEstimate: number; last: { amount: number; at: number; status: string } | null; count: number };
  subscriptions?: { new: number; renewals: number };
  series?: { key: string; label: string; collected: number; refunds: number; fees: number; net: number; payments: number }[];
  warnings?: string[];
}

interface ActivityItem {
  id: string;
  at: number;
  type: 'payment' | 'payment_failed' | 'refund' | 'admin' | 'subscription';
  title: string;
  amount?: number;
  email?: string | null;
  userId?: string | null;
  actor?: string | null;
  link?: string;
}

const money = (n: number) => inr(Math.round(n));

export function AdminOverview() {
  const [rangeKey, setRangeKey] = useState<RangeKey>('30d');
  const [custom, setCustom] = useState(() => ({ from: ymdIST(Date.now() - 29 * 86400000), to: ymdIST(Date.now()) }));
  const range = useMemo(() => rangeFor(rangeKey, custom), [rangeKey, custom]);
  const q = rangeQuery(range);

  const ov = useAdminData<Overview>(`/api/admin/overview?${q}`);
  const earn = useAdminData<Earnings>(`/api/admin/earnings?${q}`);

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const activity = useAdminData<{ items: ActivityItem[]; total: number }>(`/api/admin/activity?limit=12&q=${encodeURIComponent(debounced)}`);

  const o = ov.data;
  const e = earn.data;
  const t = e?.totals;
  const mrr = (o?.paid_renewing ?? 0) * PRO_PRICE_INR * 100;

  const signupRows = (o?.series ?? []).map((d) => ({
    label: new Date(d.day + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
    signups: d.signups,
    matches: d.matches,
  }));
  const compactSignups = signupRows.length > 120 ? monthly(o?.series ?? []) : signupRows;

  return (
    <div>
      <PageHeader
        title="Overview"
        subtitle={
          <>
            Earnings, subscriptions and growth · India time{' '}
            {e?.mode && e.mode !== 'unknown' && (
              <Badge tone={e.mode === 'live' ? 'green' : 'amber'} className="ml-1">
                <span className={`h-1.5 w-1.5 rounded-full ${e.mode === 'live' ? 'bg-emerald-400' : 'bg-amber-300'}`} /> Razorpay {e.mode}
              </Badge>
            )}
          </>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <RangePicker value={rangeKey} onChange={setRangeKey} custom={custom} onCustom={setCustom} />
            <button
              className="btn-secondary btn-sm"
              title="Refresh from Razorpay"
              onClick={() => {
                void ov.reload();
                void earn.reload(`/api/admin/earnings?${q}&refresh=1`);
                void activity.reload();
              }}
            >
              {ov.loading || earn.loading ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />} Refresh
            </button>
          </div>
        }
      />

      {(ov.error || earn.error) && (
        <div className="mb-4 space-y-2">
          {ov.error && <ErrorBox onRetry={() => void ov.reload()}>{ov.error}</ErrorBox>}
          {earn.error && <ErrorBox onRetry={() => void earn.reload()}>Earnings: {earn.error}</ErrorBox>}
        </div>
      )}
      {e && !e.configured && <Notice>Razorpay keys are not set on this server, so earnings cannot be shown.</Notice>}
      {!!e?.warnings?.length && (
        <div className="mb-4">
          <Notice>Some Razorpay data could not be read: {e.warnings.join(' · ')}</Notice>
        </div>
      )}

      {/* Earnings hero */}
      <div className="grid gap-4 lg:grid-cols-3">
        <TiltCard className="card relative flex flex-col overflow-hidden p-6 lg:col-span-2">
          <div className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 right-0 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-emerald-300">
                <TrendingUp className="h-4 w-4" /> Net earnings
              </div>
              <div className="mt-2 bg-gradient-to-r from-white via-emerald-100 to-emerald-300 bg-clip-text text-4xl font-bold tracking-tight text-transparent sm:text-5xl">
                {t ? <CountUp value={t.net} format={money} /> : <span className="inline-block h-12 w-48 animate-pulse rounded-lg bg-ink-700/70" />}
              </div>
              <p className="mt-2 text-sm text-slate-400">After Razorpay fees, refunds and chargebacks.</p>
            </div>
            <div className="rounded-2xl border border-ink-700 bg-ink-900/60 px-4 py-3 text-right">
              <div className="text-[11px] uppercase tracking-wide text-slate-500">All time</div>
              <div className="text-lg font-semibold text-white">{e?.allTime ? money(e.allTime.net) : '—'}</div>
              <div className="text-[11px] text-slate-500">net · {e?.allTime ? money(e.allTime.collected) : '—'} collected</div>
            </div>
          </div>
          <div className="relative mt-auto grid grid-cols-2 gap-3 pt-6 sm:grid-cols-4">
            {[
              { label: 'Collected', v: t?.collected, cls: 'text-white', sub: `${num(t?.payments)} payment${t?.payments === 1 ? '' : 's'}` },
              { label: 'Razorpay fees', v: t ? -t.fees : undefined, cls: 'text-slate-300', sub: t ? `incl. ${inr(t.tax)} GST` : '' },
              { label: 'Refunds', v: t ? -t.refunds : undefined, cls: 'text-rose-200', sub: '' },
              { label: 'Chargebacks', v: t ? -t.chargebacks : undefined, cls: 'text-rose-200', sub: '' },
            ].map((x) => (
              <div key={x.label} className="rounded-xl border border-ink-700/80 bg-ink-900/50 px-3 py-2.5">
                <div className="text-[11px] uppercase tracking-wide text-slate-500">{x.label}</div>
                <div className={`mt-0.5 text-base font-semibold ${x.cls}`}>{x.v === undefined ? '—' : <CountUp value={x.v} format={money} />}</div>
                {x.sub && <div className="text-[11px] text-slate-500">{x.sub}</div>}
              </div>
            ))}
          </div>
        </TiltCard>

        <TiltCard delay={0.05} className="card relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-sky-500/20 blur-3xl" />
          <div className="relative">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-sky-300">
              <Landmark className="h-4 w-4" /> Bank payouts
            </div>
            <div className="mt-2 text-3xl font-bold tracking-tight text-white">
              {e?.payouts ? <CountUp value={e.payouts.settled} format={money} /> : <span className="inline-block h-9 w-32 animate-pulse rounded-lg bg-ink-700/70" />}
            </div>
            <p className="mt-1 text-sm text-slate-400">Sent to your bank in this period</p>
            <div className="mt-5 space-y-2 text-sm">
              <Row label="Waiting to be paid (estimate)" value={e?.payouts ? money(e.payouts.pendingEstimate) : '—'} strong />
              <Row label="Paid to bank, all time" value={e?.payouts ? money(e.payouts.settledAllTime) : '—'} />
              <Row
                label="Last payout"
                value={e?.payouts?.last ? `${money(e.payouts.last.amount)} · ${dateIST(e.payouts.last.at * 1000)}` : 'None yet'}
              />
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-slate-500">Razorpay usually pays out a few working days after each payment.</p>
          </div>
        </TiltCard>
      </div>

      {/* Revenue chart */}
      <Section
        className="mt-4"
        title="Revenue"
        subtitle={e?.bucket === 'month' ? 'Per month' : 'Per day'}
        delay={0.05}
        action={e?.fetchedAt ? <span className="text-[11px] text-slate-500">Razorpay data from {relative(e.fetchedAt)}</span> : null}
      >
        {e?.series ? (
          <BarChart
            rows={e.series.map((s) => ({ label: s.label, collected: s.collected, net: Math.max(0, s.net) }))}
            series={[
              { key: 'collected', label: 'Collected', className: 'bg-gradient-to-t from-brand-600 to-brand-400' },
              { key: 'net', label: 'Net', className: 'bg-gradient-to-t from-emerald-600 to-emerald-300' },
            ]}
            format={money}
            empty="No payments in this period yet."
          />
        ) : (
          <div className="h-[220px] animate-pulse rounded-xl bg-ink-800/60" />
        )}
      </Section>

      {/* Subscriptions */}
      <h2 className="mb-3 mt-8 text-xs font-semibold uppercase tracking-wider text-slate-500">Subscriptions</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Active paid Pro" value={o?.paid_active} icon={<Crown className="h-4 w-4" />} tone="amber" hint={o ? `${o.paid_renewing} renewing` : undefined} />
        <StatCard label="Complimentary Pro" value={o?.comp_active} icon={<Gift className="h-4 w-4" />} tone="violet" delay={0.03} hint={o ? `${o.comp_lifetime} lifetime` : undefined} />
        <StatCard label="Monthly recurring" value={o ? mrr : undefined} format={money} icon={<Repeat className="h-4 w-4" />} tone="green" delay={0.06} hint="Renewing plans × ₹99" />
        <StatCard label="Pro users in total" value={o?.pro_total} icon={<Sparkles className="h-4 w-4" />} tone="brand" delay={0.09} hint="Paid + complimentary" />
        <StatCard label="New subscriptions" value={e?.subscriptions?.new ?? (e && !e.configured ? 0 : undefined)} icon={<Zap className="h-4 w-4" />} tone="green" delay={0.12} hint="First payment in period" />
        <StatCard label="Renewals" value={e?.subscriptions?.renewals ?? (e && !e.configured ? 0 : undefined)} icon={<RefreshCw className="h-4 w-4" />} tone="sky" delay={0.15} hint="Repeat payments in period" />
        <StatCard label="Cancellations" value={o?.cancellations} icon={<XCircle className="h-4 w-4" />} tone="rose" delay={0.18} hint="Renewal turned off in period" />
        <StatCard
          label="Failed payments"
          value={t?.failed ?? (e && !e.configured ? 0 : undefined)}
          icon={<AlertTriangle className="h-4 w-4" />}
          tone="rose"
          delay={0.21}
          hint={o ? `${o.failed_renewals} subscription${o.failed_renewals === 1 ? '' : 's'} retrying now` : undefined}
        />
      </div>

      {/* Growth */}
      <h2 className="mb-3 mt-8 text-xs font-semibold uppercase tracking-wider text-slate-500">Growth and usage</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="New sign-ups" value={o?.signups} icon={<UserPlus className="h-4 w-4" />} tone="brand" hint={o ? `+${o.guests_new} guests · ${num(o.accounts_total)} accounts total` : undefined} />
        <StatCard label="Successful matches" value={o?.matches} icon={<Users className="h-4 w-4" />} tone="green" delay={0.03} hint={o ? `${o.private_rooms} invite rooms too` : undefined} />
        <StatCard
          label="Average wait"
          value={o?.avg_wait_seconds ?? (o ? 0 : undefined)}
          format={(n) => (o?.avg_wait_seconds == null ? '—' : waitText(Math.round(n)))}
          icon={<CalendarClock className="h-4 w-4" />}
          tone="sky"
          delay={0.06}
          hint={o ? (o.wait_samples ? `From ${o.wait_samples} match${o.wait_samples === 1 ? '' : 'es'}` : 'Tracked from today on') : undefined}
        />
        <StatCard label="Active users" value={o?.active_users} icon={<UserCheck className="h-4 w-4" />} tone="violet" delay={0.09} hint={o ? `Signed in during period · ${num(o.submissions)} submissions` : undefined} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Section className="lg:col-span-3" title="Sign-ups and matches" subtitle={compactSignups === signupRows ? 'Per day' : 'Per month'}>
          {o ? (
            <BarChart
              rows={compactSignups}
              series={[
                { key: 'signups', label: 'Sign-ups', className: 'bg-gradient-to-t from-fuchsia-600 to-fuchsia-400' },
                { key: 'matches', label: 'Matches', className: 'bg-gradient-to-t from-sky-600 to-sky-300' },
              ]}
              height={180}
            />
          ) : (
            <div className="h-[200px] animate-pulse rounded-xl bg-ink-800/60" />
          )}
        </Section>
        <Section className="lg:col-span-2" title="Upgrade funnel" subtitle="All time, accounts with an email">
          {o ? (
            <Funnel
              steps={[
                { label: 'Accounts', value: o.funnel.accounts },
                { label: 'Matched at least once', value: o.funnel.matched_once },
                { label: 'Used all 7 free matches', value: o.funnel.reached_limit },
                { label: 'Opened checkout', value: o.funnel.opened_checkout },
                { label: 'Paid', value: o.funnel.paid },
              ]}
              footnote="Steps can overlap: someone can open checkout before using all free matches."
            />
          ) : (
            <div className="h-[220px] animate-pulse rounded-xl bg-ink-800/60" />
          )}
        </Section>
      </div>

      {/* Activity */}
      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Section
          className="lg:col-span-3"
          title="Recent activity"
          subtitle="Payments, refunds and admin changes"
          action={
            <label className="relative block w-56 max-w-full">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input className="input py-1.5 pl-8 text-xs" placeholder="Search email or text" value={search} onChange={(ev) => setSearch(ev.target.value)} />
            </label>
          }
        >
          {activity.error && <ErrorBox onRetry={() => void activity.reload()}>{activity.error}</ErrorBox>}
          {!activity.data && !activity.error && <div className="h-40 animate-pulse rounded-xl bg-ink-800/60" />}
          {activity.data && activity.data.items.length === 0 && <p className="py-8 text-center text-sm text-slate-500">{debounced ? 'Nothing matches that search.' : 'No activity yet.'}</p>}
          <ul className="divide-y divide-ink-700/70">
            {activity.data?.items.map((it, i) => (
              <motion.li key={it.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} className="flex items-center gap-3 py-2.5">
                <ActivityDot type={it.type} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm text-slate-200">{it.title}</div>
                  <div className="truncate text-xs text-slate-500">
                    {it.userId ? (
                      <Link href={`/admin/users/${it.userId}`} className="hover:text-brand-300">
                        {it.email ?? 'User'}
                      </Link>
                    ) : (
                      it.email ?? '—'
                    )}
                    {it.actor && <> · by {it.actor}</>} · {relative(it.at)}
                  </div>
                </div>
                {typeof it.amount === 'number' && (
                  <div className={`shrink-0 text-sm font-semibold ${it.type === 'payment' ? 'text-emerald-300' : it.type === 'refund' ? 'text-rose-300' : 'text-slate-400'}`}>
                    {it.link ? (
                      <a href={it.link} target="_blank" rel="noreferrer" className="hover:underline">
                        {inr(it.amount)}
                      </a>
                    ) : (
                      inr(it.amount)
                    )}
                  </div>
                )}
              </motion.li>
            ))}
          </ul>
        </Section>
        <Section className="lg:col-span-2" title="Newest accounts" action={<Link href="/admin/users" className="text-xs text-brand-300 hover:underline">All users →</Link>}>
          <ul className="divide-y divide-ink-700/70">
            {(o?.recent_signups ?? []).map((u) => (
              <li key={u.id}>
                <Link href={`/admin/users/${u.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-white">
                  <div className="min-w-0">
                    <div className="truncate text-slate-200">{u.display_name || u.email}</div>
                    <div className="truncate text-xs text-slate-500">{u.email}</div>
                  </div>
                  <span className="shrink-0 text-xs text-slate-500">{relative(u.created_at)}</span>
                </Link>
              </li>
            ))}
            {o && o.recent_signups.length === 0 && <li className="py-6 text-center text-sm text-slate-500">No accounts yet.</li>}
          </ul>
        </Section>
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-ink-700/60 pb-2 last:border-0">
      <span className="text-slate-400">{label}</span>
      <span className={strong ? 'font-semibold text-white' : 'text-slate-200'}>{value}</span>
    </div>
  );
}

function ActivityDot({ type }: { type: ActivityItem['type'] }) {
  const cls =
    type === 'payment'
      ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.7)]'
      : type === 'payment_failed' || type === 'refund'
        ? 'bg-rose-400 shadow-[0_0_12px_rgba(251,113,133,0.6)]'
        : type === 'admin'
          ? 'bg-fuchsia-400 shadow-[0_0_12px_rgba(232,121,249,0.6)]'
          : 'bg-sky-400';
  return <span className={`h-2 w-2 shrink-0 rounded-full ${cls}`} />;
}

function monthly(series: { day: string; signups: number; matches: number }[]) {
  const m = new Map<string, { label: string; signups: number; matches: number }>();
  for (const d of series) {
    const key = d.day.slice(0, 7);
    const row = m.get(key) ?? {
      label: new Date(key + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
      signups: 0,
      matches: 0,
    };
    row.signups += d.signups;
    row.matches += d.matches;
    m.set(key, row);
  }
  return Array.from(m.values());
}
