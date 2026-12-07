'use client';
import Link from 'next/link';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, CalendarClock, Crown, ExternalLink, Landmark, RefreshCw } from 'lucide-react';
import { dateIST, inr, relative, useAdminData } from '@/lib/admin';
import { ErrorBox, Spinner } from '@/components/ui';
import { Badge, Notice, PageHeader, Section } from './parts';

interface Payment {
  id: string;
  at: number;
  amount: number;
  fee: number;
  refunded: number;
  status: string;
  captured: boolean;
  method: string | null;
  reason: string | null;
  userId: string | null;
  email: string | null;
  name: string | null;
  link: string;
}

interface BillingData {
  configured: boolean;
  mode: 'live' | 'test' | 'unknown';
  payments: Payment[];
  failed: Payment[];
  settlements: { id: string; at: number; amount: number; fees: number; status: string; utr: string | null; link: string }[];
  endingSoon: { userId: string; email: string | null; name: string | null; type: 'paid' | 'complimentary'; endsAt: string }[];
  troubled: { userId: string; email: string | null; status: string; paidUntil: string | null; link: string | null }[];
  pro: {
    userId: string;
    email: string | null;
    name: string | null;
    paid: boolean;
    comp: boolean;
    status: string | null;
    paidUntil: string | null;
    renewing: boolean;
    compLifetime: boolean;
    compUntil: string | null;
  }[];
  fetchedAt?: number;
  warnings: string[];
}

const TABS = [
  ['payments', 'Payments'],
  ['pro', 'Pro members'],
  ['payouts', 'Bank payouts'],
] as const;

function statusTone(p: Payment): 'green' | 'rose' | 'amber' | 'slate' {
  if (p.refunded > 0) return 'amber';
  if (p.captured) return 'green';
  if (p.status === 'failed') return 'rose';
  return 'slate';
}

export function AdminBilling() {
  const { data, error, loading, reload } = useAdminData<BillingData>('/api/admin/billing');
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('payments');

  return (
    <div>
      <PageHeader
        title="Billing"
        subtitle={
          <>
            Payments come straight from Razorpay.{' '}
            {data?.mode && data.mode !== 'unknown' && <Badge tone={data.mode === 'live' ? 'green' : 'amber'}>Razorpay {data.mode}</Badge>}
          </>
        }
        action={
          <div className="flex items-center gap-2">
            {data?.fetchedAt && <span className="text-[11px] text-slate-500">Updated {relative(data.fetchedAt)}</span>}
            <button className="btn-secondary btn-sm" onClick={() => void reload('/api/admin/billing?refresh=1')}>
              {loading ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />} Refresh
            </button>
            <a className="btn-secondary btn-sm" href="https://dashboard.razorpay.com/app/payments" target="_blank" rel="noreferrer">
              Razorpay <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        }
      />
      {error && <ErrorBox onRetry={() => void reload()}>{error}</ErrorBox>}
      {data && !data.configured && <Notice>Razorpay keys are not set on this server, so payments cannot be listed.</Notice>}
      {!!data?.warnings.length && (
        <div className="mb-4">
          <Notice>Some Razorpay data could not be read: {data.warnings.join(' · ')}</Notice>
        </div>
      )}

      {/* Needs attention */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="Ending in the next 14 days" subtitle="Renewal turned off, or a complimentary grant running out" action={<CalendarClock className="h-4 w-4 text-amber-300" />}>
          {!data ? (
            <div className="h-24 animate-pulse rounded-xl bg-ink-800/60" />
          ) : data.endingSoon.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">Nothing ending soon.</p>
          ) : (
            <ul className="divide-y divide-ink-700/70">
              {data.endingSoon.map((r) => (
                <li key={r.userId + r.type} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <Link href={`/admin/users/${r.userId}`} className="min-w-0 truncate text-slate-200 hover:text-brand-300">
                    {r.email ?? r.name}
                  </Link>
                  <span className="shrink-0 text-xs text-slate-400">
                    <Badge tone={r.type === 'paid' ? 'amber' : 'violet'}>{r.type}</Badge> {dateIST(r.endsAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Failed renewals" subtitle="Razorpay is retrying, or has stopped (halted)" action={<AlertTriangle className="h-4 w-4 text-rose-300" />}>
          {!data ? (
            <div className="h-24 animate-pulse rounded-xl bg-ink-800/60" />
          ) : data.troubled.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No failed renewals.</p>
          ) : (
            <ul className="divide-y divide-ink-700/70">
              {data.troubled.map((r) => (
                <li key={r.userId} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <Link href={`/admin/users/${r.userId}`} className="min-w-0 truncate text-slate-200 hover:text-brand-300">
                    {r.email ?? r.userId}
                  </Link>
                  <Badge tone="rose">{r.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Failed payments" subtitle="Most recent attempts that did not go through" action={<AlertTriangle className="h-4 w-4 text-rose-300" />}>
          {!data ? (
            <div className="h-24 animate-pulse rounded-xl bg-ink-800/60" />
          ) : data.failed.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No failed payments.</p>
          ) : (
            <ul className="divide-y divide-ink-700/70">
              {data.failed.slice(0, 6).map((p) => (
                <li key={p.id} className="py-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-slate-200">{p.email ?? 'Unknown'}</span>
                    <a href={p.link} target="_blank" rel="noreferrer" className="shrink-0 text-xs text-slate-400 hover:text-brand-300">
                      {dateIST(p.at)}
                    </a>
                  </div>
                  {p.reason && <div className="truncate text-xs text-slate-500">{p.reason}</div>}
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <div className="mt-6 flex gap-1 rounded-xl border border-ink-700 bg-ink-900/80 p-1 sm:w-fit">
        {TABS.map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`relative flex-1 rounded-lg px-4 py-1.5 text-sm transition sm:flex-none ${tab === k ? 'text-white' : 'text-slate-400 hover:text-white'}`}>
            {tab === k && <motion.span layoutId="billing-tab" className="absolute inset-0 rounded-lg bg-ink-700" />}
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>

      <div className="card mt-3 overflow-hidden">
        <div className="overflow-x-auto">
          {tab === 'payments' && (
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-ink-700 text-left text-[11px] uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Fee</th>
                  <th className="px-4 py-3 font-medium">Method</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {data?.payments.map((p) => (
                  <tr key={p.id} className="border-b border-ink-700/60 hover:bg-white/[0.03]">
                    <td className="px-4 py-2.5 text-slate-400">{dateIST(p.at, true)}</td>
                    <td className="px-4 py-2.5">
                      {p.userId ? (
                        <Link href={`/admin/users/${p.userId}`} className="text-slate-200 hover:text-brand-300">
                          {p.email ?? p.name ?? 'User'}
                        </Link>
                      ) : (
                        <span className="text-slate-300">{p.email ?? '—'}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-white">{inr(p.amount)}</td>
                    <td className="px-4 py-2.5 text-slate-400">{p.captured ? inr(p.fee) : '—'}</td>
                    <td className="px-4 py-2.5 uppercase text-slate-400">{p.method ?? '—'}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={statusTone(p)}>{p.refunded > 0 ? `refunded ${inr(p.refunded)}` : p.status}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <a href={p.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-brand-300 hover:underline">
                        Details / refund <ExternalLink className="h-3 w-3" />
                      </a>
                    </td>
                  </tr>
                ))}
                {data && data.payments.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      No payments yet.
                    </td>
                  </tr>
                )}
                {!data && !error && (
                  <tr>
                    <td colSpan={7} className="p-4">
                      <div className="h-32 animate-pulse rounded-xl bg-ink-800/60" />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {tab === 'pro' && (
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-ink-700 text-left text-[11px] uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Access</th>
                  <th className="px-4 py-3 font-medium">Until</th>
                  <th className="px-4 py-3 font-medium">Renewal</th>
                </tr>
              </thead>
              <tbody>
                {data?.pro.map((r) => (
                  <tr key={r.userId} className="border-b border-ink-700/60 hover:bg-white/[0.03]">
                    <td className="px-4 py-2.5">
                      <Link href={`/admin/users/${r.userId}`} className="text-slate-200 hover:text-brand-300">
                        {r.email ?? r.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {r.paid && (
                          <Badge tone="amber">
                            <Crown className="h-3 w-3" /> Paid
                          </Badge>
                        )}
                        {r.comp && <Badge tone="violet">{r.compLifetime ? 'Lifetime' : 'Complimentary'}</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-400">{r.paid ? dateIST(r.paidUntil) : r.compLifetime ? 'Lifetime' : dateIST(r.compUntil)}</td>
                    <td className="px-4 py-2.5 text-slate-400">{r.paid ? (r.renewing ? 'Renews' : 'Turned off') : '—'}</td>
                  </tr>
                ))}
                {data && data.pro.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                      No Pro members yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {tab === 'payouts' && (
            <table className="w-full min-w-[600px] text-sm">
              <thead>
                <tr className="border-b border-ink-700 text-left text-[11px] uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Paid to bank</th>
                  <th className="px-4 py-3 font-medium">Fees</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Bank reference (UTR)</th>
                </tr>
              </thead>
              <tbody>
                {data?.settlements.map((s) => (
                  <tr key={s.id} className="border-b border-ink-700/60 hover:bg-white/[0.03]">
                    <td className="px-4 py-2.5 text-slate-400">{dateIST(s.at, true)}</td>
                    <td className="px-4 py-2.5 font-semibold text-white">{inr(s.amount)}</td>
                    <td className="px-4 py-2.5 text-slate-400">{inr(s.fees)}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={s.status === 'processed' ? 'green' : s.status === 'failed' ? 'rose' : 'amber'}>{s.status}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-400">{s.utr ?? '—'}</td>
                  </tr>
                ))}
                {data && data.settlements.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                      <Landmark className="mx-auto mb-2 h-5 w-5" />
                      No bank payouts yet. Razorpay sends money to your bank a few working days after payments.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
