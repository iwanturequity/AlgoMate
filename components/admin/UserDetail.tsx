'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Ban,
  CalendarDays,
  Check,
  Copy,
  Crown,
  ExternalLink,
  Gift,
  History,
  Infinity as InfinityIcon,
  RotateCcw,
  ShieldCheck,
  TrendingDown,
  UserCheck,
} from 'lucide-react';
import { adminFetch, dateIST, inr, relative, useAdminData, ymdIST } from '@/lib/admin';
import { Avatar, ErrorBox, Modal, PageLoader, Spinner } from '@/components/ui';
import { Badge, Notice, Section, TiltCard } from './parts';
import { useAdmin } from './AdminShell';

interface Detail {
  user: {
    id: string;
    email: string | null;
    is_guest: boolean;
    created_at: string;
    last_sign_in_at: string | null;
    email_confirmed_at: string | null;
    banned_until: string | null;
    providers: string[];
  };
  profile: { display_name: string } | null;
  is_admin: boolean;
  matches_used: number;
  free_limit: number;
  rooms_total: number;
  submissions: number;
  solved: number;
  last_active: string | null;
  subscription: {
    provider_subscription_id: string | null;
    status: string;
    current_period_end: string | null;
    cancel_at_period_end: boolean;
    created_at: string;
  } | null;
  grant: { lifetime: boolean; expires_at: string | null; note: string | null; updated_at: string } | null;
  has_paid: boolean;
  has_comp: boolean;
  history: { at: string; kind: string; title: string; amount?: number; actor?: string | null; link?: string; tone: 'good' | 'bad' | 'info' | 'admin' }[];
  warnings: string[];
}

const DAY = 86400000;
const QUICK_DAYS = [7, 30, 90, 180, 365];

type Pending =
  | { kind: 'lifetime' }
  | { kind: 'revoke' }
  | { kind: 'downgrade' }
  | { kind: 'suspend'; suspend: boolean }
  | null;

export function AdminUserDetail({ id }: { id: string }) {
  const me = useAdmin();
  const { data, error, loading, reload } = useAdminData<Detail>(`/api/admin/users/${id}`);
  const [days, setDays] = useState<number | ''>(30);
  const [mode, setMode] = useState<'days' | 'date'>('days');
  const [date, setDate] = useState(() => ymdIST(Date.now() + 30 * DAY));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [when, setWhen] = useState<'period_end' | 'now'>('period_end');
  const [copied, setCopied] = useState(false);

  const compActive = !!data?.has_comp;
  const compLifetime = compActive && !!data?.grant?.lifetime;
  const compUntil = compActive && !compLifetime ? data?.grant?.expires_at ?? null : null;
  const paidUntil = data?.has_paid ? data.subscription?.current_period_end ?? null : null;
  const renewing = !!data?.has_paid && !data.subscription?.cancel_at_period_end;
  const banned = !!data?.user.banned_until && new Date(data.user.banned_until).getTime() > Date.now();

  const preview = useMemo(() => {
    if (mode === 'date') {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
      if (!m) return null;
      return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 23, 59, 59) - 330 * 60000);
    }
    if (!days || days < 1) return null;
    const base = compUntil && new Date(compUntil).getTime() > Date.now() ? new Date(compUntil).getTime() : Date.now();
    return new Date(base + Number(days) * DAY);
  }, [mode, date, days, compUntil]);

  const act = async (label: string, body: Record<string, unknown>, okText: string) => {
    setBusy(label);
    setMsg(null);
    try {
      await adminFetch(`/api/admin/users/${id}/premium`, { method: 'POST', body: { ...body, note: note.trim() || undefined } });
      setMsg({ tone: 'ok', text: okText });
      setNote('');
      setPending(null);
      await reload();
    } catch (e) {
      setMsg({ tone: 'err', text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const suspend = async (on: boolean) => {
    setBusy('suspend');
    setMsg(null);
    try {
      await adminFetch(`/api/admin/users/${id}/suspend`, { method: 'POST', body: { suspend: on } });
      setMsg({ tone: 'ok', text: on ? 'Account suspended. They cannot sign in now.' : 'Account restored. They can sign in again.' });
      setPending(null);
      await reload();
    } catch (e) {
      setMsg({ tone: 'err', text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  if (loading && !data) return <PageLoader label="Loading user…" />;
  if (error && !data)
    return (
      <div>
        <BackLink />
        <ErrorBox onRetry={() => void reload()}>{error}</ErrorBox>
      </div>
    );
  if (!data) return null;

  const name = data.profile?.display_name || data.user.email?.split('@')[0] || 'Guest';
  const planTitle = data.has_paid ? 'Pro (paid)' : compLifetime ? 'Pro (lifetime, complimentary)' : compActive ? 'Pro (complimentary)' : data.user.is_guest ? 'Guest' : 'Free';
  const source = data.has_paid && compActive ? 'Paid subscription and a complimentary grant' : data.has_paid ? 'Paid subscription (Razorpay)' : compActive ? 'Complimentary grant by an admin' : 'No Pro access';
  const ends = data.has_paid
    ? renewing
      ? `Renews on ${dateIST(paidUntil)}`
      : `Ends on ${dateIST(paidUntil)}`
    : compLifetime
      ? 'Never (lifetime)'
      : compUntil
        ? `Ends on ${dateIST(compUntil)}`
        : '—';

  return (
    <div>
      <BackLink />

      {/* Header */}
      <TiltCard className="card relative mb-4 overflow-hidden p-5">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-4">
          <motion.div initial={{ scale: 0.6, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }}>
            <Avatar id={data.user.id} name={name} size={56} />
          </motion.div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold text-white">{name}</h1>
              {data.has_paid ? <Badge tone="amber">Pro · paid</Badge> : compActive ? <Badge tone="violet">{compLifetime ? 'Pro · lifetime' : 'Pro · complimentary'}</Badge> : data.user.is_guest ? <Badge>Guest</Badge> : <Badge tone="brand">Free</Badge>}
              {data.is_admin && <Badge tone="green">Admin</Badge>}
              {banned && <Badge tone="rose">Suspended</Badge>}
            </div>
            <div className="mt-1 truncate text-sm text-slate-400">{data.user.email ?? 'Guest account (no email)'}</div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
              <span>Joined {dateIST(data.user.created_at)}</span>
              <span>Last sign-in {relative(data.user.last_sign_in_at)}</span>
              <button
                className="inline-flex items-center gap-1 hover:text-slate-300"
                onClick={() => {
                  void navigator.clipboard?.writeText(data.user.id);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} {copied ? 'Copied' : 'Copy user ID'}
              </button>
            </div>
          </div>
        </div>
      </TiltCard>

      {msg && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="mb-4">
          {msg.tone === 'ok' ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2.5 text-sm text-emerald-200">
              <Check className="h-4 w-4" /> {msg.text}
            </div>
          ) : (
            <ErrorBox>{msg.text}</ErrorBox>
          )}
        </motion.div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Premium access */}
        <Section className="lg:col-span-2" title="Premium access" subtitle="Give Pro without payment, extend it, or move the user back to Free">
          <div className="grid gap-3 sm:grid-cols-3">
            <Info label="Current plan" value={planTitle} icon={data.has_paid || compActive ? <Crown className="h-4 w-4 text-amber-300" /> : undefined} />
            <Info label="Access from" value={source} />
            <Info label="Ends" value={ends} />
          </div>
          {data.has_paid && compActive && (
            <p className="mt-3 text-xs text-slate-500">
              Complimentary Pro also active {compLifetime ? 'for life' : `until ${dateIST(compUntil)}`}. It keeps Pro on if the paid plan stops.
            </p>
          )}

          {data.user.is_guest ? (
            <div className="mt-5">
              <Notice>This is a guest account. Guests cannot use matchmaking, so Pro would do nothing. Ask them to add an email first.</Notice>
            </div>
          ) : (
            <>
              <div className="mt-6 rounded-2xl border border-ink-700 bg-ink-900/50 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-white">
                    <Gift className="h-4 w-4 text-fuchsia-300" /> {compActive && !compLifetime ? 'Extend complimentary Pro' : 'Grant complimentary Pro'}
                  </div>
                  <div className="flex gap-1 rounded-lg border border-ink-700 bg-ink-850 p-0.5 text-xs">
                    {(
                      [
                        ['days', 'Add days'],
                        ['date', 'Set end date'],
                      ] as const
                    ).map(([k, l]) => (
                      <button key={k} onClick={() => setMode(k)} className={`relative rounded-md px-2.5 py-1 ${mode === k ? 'text-white' : 'text-slate-400 hover:text-white'}`}>
                        {mode === k && <motion.span layoutId="grant-mode" className="absolute inset-0 rounded-md bg-ink-700" />}
                        <span className="relative">{l}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {mode === 'days' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {QUICK_DAYS.map((d) => (
                      <motion.button
                        key={d}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => setDays(d)}
                        className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                          days === d ? 'border-fuchsia-400/60 bg-fuchsia-500/15 text-white shadow-[0_0_20px_-6px_rgba(232,121,249,0.7)]' : 'border-ink-600 bg-ink-800 text-slate-300 hover:border-ink-500'
                        }`}
                      >
                        {d} days
                      </motion.button>
                    ))}
                    <label className="flex items-center gap-2 text-sm text-slate-400">
                      or
                      <input
                        type="number"
                        min={1}
                        max={3650}
                        className="input w-24 py-2"
                        placeholder="Days"
                        value={days}
                        onChange={(e) => setDays(e.target.value === '' ? '' : Math.max(0, Math.min(3650, Math.floor(Number(e.target.value)))))}
                        aria-label="Custom number of days"
                      />
                      days
                    </label>
                  </div>
                ) : (
                  <label className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
                    <CalendarDays className="h-4 w-4" /> Pro until the end of
                    <input type="date" className="input w-auto py-2" value={date} min={ymdIST(Date.now() + DAY)} onChange={(e) => setDate(e.target.value)} aria-label="End date" />
                    <span className="text-xs text-slate-500">(India time)</span>
                  </label>
                )}

                <input className="input mt-3" placeholder="Note for the history (optional), e.g. contest prize" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm text-slate-400">
                    {compLifetime && mode === 'days' ? (
                      'This user already has lifetime Pro.'
                    ) : preview ? (
                      <>
                        Pro will last until <span className="font-semibold text-white">{dateIST(preview)}</span>
                        {mode === 'days' && compUntil ? <span className="text-slate-500"> (added after the current end date)</span> : null}
                        {mode === 'date' && compLifetime ? <span className="text-amber-200"> · replaces lifetime</span> : null}
                      </>
                    ) : (
                      'Choose days or a date.'
                    )}
                  </div>
                  <button
                    className="btn-primary"
                    disabled={!!busy || !preview || (compLifetime && mode === 'days')}
                    onClick={() =>
                      mode === 'days'
                        ? act('extend', { action: 'extend', days: Number(days) }, `Complimentary Pro now lasts until ${dateIST(preview!)}.`)
                        : act('set_date', { action: 'set_date', date }, `Complimentary Pro now ends on ${dateIST(preview!)}.`)
                    }
                  >
                    {busy === 'extend' || busy === 'set_date' ? <Spinner /> : <Gift className="h-4 w-4" />}
                    {mode === 'date' ? 'Set end date' : compActive && !compLifetime ? 'Extend Pro' : 'Grant Pro'}
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn-secondary" disabled={!!busy || compLifetime} onClick={() => setPending({ kind: 'lifetime' })}>
                  <InfinityIcon className="h-4 w-4 text-fuchsia-300" /> {compLifetime ? 'Has lifetime Pro' : 'Grant lifetime Pro'}
                </button>
                <button className="btn-secondary" disabled={!!busy || !compActive} onClick={() => setPending({ kind: 'revoke' })}>
                  <RotateCcw className="h-4 w-4" /> Revoke complimentary Pro
                </button>
                <button className="btn-danger" disabled={!!busy || (!compActive && !data.has_paid)} onClick={() => setPending({ kind: 'downgrade' })}>
                  <TrendingDown className="h-4 w-4" /> Downgrade to Free
                </button>
              </div>
            </>
          )}
        </Section>

        {/* Account */}
        <Section title="Account" subtitle={data.user.providers?.length ? `Signs in with ${data.user.providers.join(', ')}` : undefined}>
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 flex justify-between text-xs text-slate-400">
                <span>Free matches used</span>
                <span className="text-slate-200">{data.has_paid || compActive ? `${data.matches_used} (unlimited now)` : `${Math.min(data.matches_used, data.free_limit)} / ${data.free_limit}`}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-ink-800">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-brand-500 to-fuchsia-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, (data.matches_used / Math.max(1, data.free_limit)) * 100)}%` }}
                  transition={{ duration: 0.8 }}
                />
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Mini label="Rooms joined" value={data.rooms_total} />
              <Mini label="Problems solved" value={data.solved} />
              <Mini label="Submissions" value={data.submissions} />
              <Mini label="Last active" value={relative(data.last_active)} />
            </dl>
            {data.subscription?.provider_subscription_id && (
              <a
                href={`https://dashboard.razorpay.com/app/subscriptions/${data.subscription.provider_subscription_id}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-xl border border-ink-700 bg-ink-900/50 px-3 py-2 text-xs text-slate-300 hover:border-ink-500"
              >
                <span>
                  Razorpay subscription · <span className="text-slate-400">{data.subscription.status}</span>
                </span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {data.user.id !== me.id && !data.is_admin && (
              <button className={banned ? 'btn-secondary w-full' : 'btn-danger w-full'} disabled={!!busy} onClick={() => setPending({ kind: 'suspend', suspend: !banned })}>
                {busy === 'suspend' ? <Spinner /> : banned ? <UserCheck className="h-4 w-4" /> : <Ban className="h-4 w-4" />} {banned ? 'Restore account' : 'Suspend account'}
              </button>
            )}
            {data.is_admin && (
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <ShieldCheck className="h-4 w-4" /> Owner account
              </div>
            )}
          </div>
        </Section>
      </div>

      {/* History */}
      <Section className="mt-4" title="Subscription history" subtitle="Payments, grants, extensions, revocations and downgrades" action={<History className="h-4 w-4 text-slate-500" />}>
        {!!data.warnings.length && (
          <div className="mb-3">
            <Notice>Some Razorpay data could not be read, so payments may be missing: {data.warnings.join(' · ')}</Notice>
          </div>
        )}
        {data.history.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No subscription history yet.</p>
        ) : (
          <ol className="relative ml-2 border-l border-ink-700">
            {data.history.map((h, i) => (
              <motion.li key={`${h.at}-${i}`} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i * 0.03, 0.5) }} className="relative pb-4 pl-5 last:pb-0">
                <span
                  className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-ink-900 ${
                    h.tone === 'good' ? 'bg-emerald-400' : h.tone === 'bad' ? 'bg-rose-400' : h.tone === 'admin' ? 'bg-fuchsia-400' : 'bg-sky-400'
                  }`}
                />
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-sm text-slate-200">
                    {h.link ? (
                      <a href={h.link} target="_blank" rel="noreferrer" className="hover:text-brand-300 hover:underline">
                        {h.title}
                      </a>
                    ) : (
                      h.title
                    )}
                    {typeof h.amount === 'number' && <span className={`ml-2 font-semibold ${h.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{inr(h.amount)}</span>}
                  </div>
                  <div className="text-xs text-slate-500">{dateIST(h.at, true)}</div>
                </div>
                {h.actor && <div className="text-xs text-slate-500">by {h.actor}</div>}
              </motion.li>
            ))}
          </ol>
        )}
      </Section>

      {/* Confirmations */}
      <Modal open={pending?.kind === 'lifetime'} onClose={() => setPending(null)} title="Grant lifetime Pro?">
        <p className="text-sm text-slate-300">
          <span className="font-semibold text-white">{data.user.email}</span> gets Pro with no end date and no payment. You can revoke it later.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => setPending(null)}>
            Cancel
          </button>
          <button className="btn-primary" disabled={!!busy} onClick={() => act('lifetime', { action: 'lifetime' }, 'Lifetime Pro granted.')}>
            {busy === 'lifetime' ? <Spinner /> : <InfinityIcon className="h-4 w-4" />} Grant lifetime Pro
          </button>
        </div>
      </Modal>

      <Modal open={pending?.kind === 'revoke'} onClose={() => setPending(null)} title="Revoke complimentary Pro?">
        <p className="text-sm text-slate-300">
          The free Pro grant for <span className="font-semibold text-white">{data.user.email}</span> ends right away.{' '}
          {data.has_paid ? 'Their paid subscription is not touched, so they keep Pro until it ends.' : 'They go back to the Free plan.'}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => setPending(null)}>
            Cancel
          </button>
          <button className="btn-danger" disabled={!!busy} onClick={() => act('revoke', { action: 'revoke' }, 'Complimentary Pro revoked.')}>
            {busy === 'revoke' ? <Spinner /> : <RotateCcw className="h-4 w-4" />} Revoke
          </button>
        </div>
      </Modal>

      <Modal open={pending?.kind === 'downgrade'} onClose={() => setPending(null)} title="Downgrade to Free?">
        <div className="space-y-3 text-sm text-slate-300">
          <p>
            <span className="font-semibold text-white">{data.user.email}</span>
            {compActive ? ' loses their complimentary Pro right away.' : '.'}
          </p>
          {data.has_paid ? (
            <div className="space-y-2">
              <label className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${when === 'period_end' ? 'border-brand-400/60 bg-brand-500/10' : 'border-ink-600'}`}>
                <input type="radio" name="when" className="mt-1" checked={when === 'period_end'} onChange={() => setWhen('period_end')} />
                <span>
                  <span className="font-medium text-white">At the end of the paid period (recommended)</span>
                  <span className="block text-xs text-slate-400">
                    Renewal stops in Razorpay. Pro stays on until <span className="text-slate-200">{dateIST(paidUntil)}</span>, the time they already paid for.
                  </span>
                </span>
              </label>
              <label className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${when === 'now' ? 'border-rose-400/60 bg-rose-500/10' : 'border-ink-600'}`}>
                <input type="radio" name="when" className="mt-1" checked={when === 'now'} onChange={() => setWhen('now')} />
                <span>
                  <span className="font-medium text-white">Right now</span>
                  <span className="block text-xs text-slate-400">The Razorpay subscription is cancelled today. No money is refunded automatically; refund in Razorpay if needed.</span>
                </span>
              </label>
            </div>
          ) : null}
          <p className="text-xs text-slate-400">
            Takes effect: <span className="font-semibold text-white">{data.has_paid && when === 'period_end' ? dateIST(paidUntil) : 'immediately'}</span>
          </p>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => setPending(null)}>
            Cancel
          </button>
          <button
            className="btn-danger"
            disabled={!!busy}
            onClick={() =>
              act(
                'downgrade',
                { action: 'downgrade', when },
                data.has_paid && when === 'period_end' ? `Renewal stopped. Pro ends on ${dateIST(paidUntil)}.` : 'Moved to the Free plan.',
              )
            }
          >
            {busy === 'downgrade' ? <Spinner /> : <TrendingDown className="h-4 w-4" />} Downgrade
          </button>
        </div>
      </Modal>

      <Modal open={pending?.kind === 'suspend'} onClose={() => setPending(null)} title={banned ? 'Restore this account?' : 'Suspend this account?'}>
        <p className="text-sm text-slate-300">
          {banned ? (
            <>
              <span className="font-semibold text-white">{data.user.email}</span> can sign in again.
            </>
          ) : (
            <>
              <span className="font-semibold text-white">{data.user.email ?? 'This guest'}</span> cannot sign in any more and is removed from the match queue. Someone already signed in may stay signed in for up to an hour. Their plan is not changed.
            </>
          )}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => setPending(null)}>
            Cancel
          </button>
          <button className={banned ? 'btn-primary' : 'btn-danger'} disabled={!!busy} onClick={() => void suspend(!banned)}>
            {busy === 'suspend' ? <Spinner /> : banned ? <UserCheck className="h-4 w-4" /> : <Ban className="h-4 w-4" />} {banned ? 'Restore' : 'Suspend'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/admin/users" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white">
      <ArrowLeft className="h-4 w-4" /> Users
    </Link>
  );
}

function Info({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-ink-700 bg-ink-900/50 px-3 py-2.5">
      <div className="text-[11px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-white">
        {icon}
        {value}
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-ink-700 bg-ink-900/50 px-3 py-2">
      <dt className="text-[11px] uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-medium text-white">{value}</dd>
    </div>
  );
}
