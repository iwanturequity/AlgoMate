'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Check, Crown, Sparkles, UserPlus } from 'lucide-react';
import { displayName, useAuth } from '@/lib/auth';
import { errorText } from '@/lib/supabase';
import { cancelSubscription, FREE_MATCHES, PRO_PRICE_INR, startCheckout, useMatchAccess, type MatchAccess } from '@/lib/billing';
import { formatDate } from '@/lib/format';
import { ErrorBox, Spinner } from './ui';

export const PRO_FEATURES = ['Unlimited matchmaking', 'Video, chat and shared editor in every match', 'Every problem and the judge', 'Cancel any time'];

/** Opens Razorpay Checkout. Calls onPaid after the server confirmed the payment. */
export function UpgradeButton({
  onPaid,
  className = 'btn-primary w-full',
  label,
}: {
  onPaid?: () => void;
  className?: string;
  label?: string;
}) {
  const { user, profile, isGuest } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!user || isGuest) {
    return (
      <Link href={user ? '/login?upgrade=1&next=/pricing' : '/login?next=/pricing'} className={className}>
        <UserPlus className="h-4 w-4" /> Create a free account first
      </Link>
    );
  }

  return (
    <div>
      <button
        className={className}
        disabled={busy || done}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const r = await startCheckout({ name: displayName(profile, user), email: user.email });
            if (r === 'paid') {
              setDone(true);
              onPaid?.();
            }
          } catch (e) {
            setError(errorText(e, 'Could not start the payment.'));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Spinner /> : <Crown className="h-4 w-4" />} {done ? 'Pro is on – enjoy!' : (label ?? `Upgrade to Pro · ₹${PRO_PRICE_INR}/month`)}
      </button>
      {error && (
        <div className="mt-3">
          <ErrorBox>{error}</ErrorBox>
        </div>
      )}
    </div>
  );
}

/** Lets a guest add an email + password (keeps everything) so they can use matchmaking. */
export function GuestUpgradeForm({ onDone }: { onDone?: () => void }) {
  const { upgradeGuest } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        setInfo(null);
        try {
          const { needsConfirmation } = await upgradeGuest(email, password);
          if (needsConfirmation) setInfo('Check your inbox and click the link to confirm your email, then come back.');
          else onDone?.();
        } catch (err) {
          const msg = errorText(err);
          setError(/already|registered|exists/i.test(msg) ? 'This email already has an account. Sign out and sign in with it instead.' : msg);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <label className="label" htmlFor="up-email">
          Email
        </label>
        <input id="up-email" type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="up-password">
          Password
        </label>
        <input
          id="up-password"
          type="password"
          className="input"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
        />
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      {info && <div className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">{info}</div>}
      <button className="btn-primary w-full" disabled={busy}>
        {busy ? <Spinner /> : <UserPlus className="h-4 w-4" />} Create free account
      </button>
    </form>
  );
}

export function FeatureList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 text-sm text-slate-300">
      {items.map((f) => (
        <li key={f} className="flex items-start gap-2">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> {f}
        </li>
      ))}
    </ul>
  );
}

/** Small status line: "5 of 7 free matches left" or "Pro". */
export function MatchAllowance({ access }: { access: MatchAccess }) {
  if (access.subscribed) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-300/10 px-2.5 py-1 text-xs font-medium text-amber-200">
        <Crown className="h-3.5 w-3.5" /> Pro · unlimited matches
      </span>
    );
  }
  const low = access.remaining <= 2;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
        low ? 'border-amber-300/30 bg-amber-300/10 text-amber-200' : 'border-ink-600 bg-ink-800 text-slate-300'
      }`}
    >
      <Sparkles className="h-3.5 w-3.5" /> {access.remaining} of {access.limit} free matches left
    </span>
  );
}

/** Call-to-action on the pricing page's Pro card. */
export function ProCta() {
  const { user, isGuest, loading } = useAuth();
  const { access, reload } = useMatchAccess(!!user && !isGuest);
  if (loading) return <div className="h-11 animate-pulse rounded-xl bg-ink-800" />;
  if (access?.subscribed) {
    return (
      <Link href="/dashboard" className="btn-secondary w-full">
        <Crown className="h-4 w-4 text-amber-300" /> You are on Pro · manage
      </Link>
    );
  }
  return <UpgradeButton onPaid={() => void reload(true)} />;
}

/** Call-to-action on the pricing page's Free card. */
export function FreeCta() {
  const { user, isGuest, loading } = useAuth();
  if (loading) return <div className="h-11 animate-pulse rounded-xl bg-ink-800" />;
  if (!user) {
    return (
      <Link href="/login?next=/match" className="btn-secondary w-full">
        Create a free account
      </Link>
    );
  }
  if (isGuest) {
    return (
      <Link href="/login?upgrade=1&next=/match" className="btn-secondary w-full">
        Add an email to your guest account
      </Link>
    );
  }
  return (
    <Link href="/match" className="btn-secondary w-full">
      Find a partner
    </Link>
  );
}

/** Dashboard card: current plan, renewal date, cancel. */
export function PlanCard({ access, onChange }: { access: MatchAccess; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const until = access.current_period_end ? formatDate(access.current_period_end) : null;

  // Pro given by the AlgoMate team, with no paid subscription behind it
  if (access.subscribed && access.comp && access.paid === false) {
    return (
      <div className="card p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-white">
          <Crown className="h-4 w-4 text-amber-300" /> AlgoMate Pro <span className="text-xs font-normal text-fuchsia-200">· complimentary</span>
        </div>
        <p className="mt-1 text-sm text-slate-400">
          Unlimited matchmaking, free of charge.{' '}
          {access.comp_lifetime ? 'Yours for life.' : access.comp_expires_at ? `Active until ${formatDate(access.comp_expires_at)}.` : ''}
        </p>
      </div>
    );
  }

  if (access.subscribed) {
    return (
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <Crown className="h-4 w-4 text-amber-300" /> AlgoMate Pro
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Unlimited matchmaking.{' '}
              {until && (access.cancel_at_period_end ? `Ends on ${until} (renewal cancelled).` : `Renews on ${until} for ₹${PRO_PRICE_INR}.`)}
            </p>
          </div>
          {!access.cancel_at_period_end &&
            (confirming ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Stop renewals? Pro stays on until {until ?? 'the end of this month'}.</span>
                <button
                  className="btn-secondary btn-sm"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      await cancelSubscription();
                      setConfirming(false);
                      onChange();
                    } catch (e) {
                      setError(errorText(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {busy ? <Spinner className="h-3.5 w-3.5" /> : 'Yes, cancel'}
                </button>
                <button className="btn-ghost btn-sm" onClick={() => setConfirming(false)}>
                  Keep Pro
                </button>
              </div>
            ) : (
              <button className="btn-ghost btn-sm text-slate-400" onClick={() => setConfirming(true)}>
                Cancel renewal
              </button>
            ))}
        </div>
        {error && (
          <div className="mt-3">
            <ErrorBox>{error}</ErrorBox>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm font-medium text-white">Free plan</div>
          <p className="mt-1 text-sm text-slate-400">
            {access.remaining > 0
              ? `${access.remaining} of ${access.limit} free matches left. Solo practice and invite links are always free.`
              : `You have used all ${FREE_MATCHES} free matches. Solo practice and invite links are still free.`}
          </p>
          <div className="mt-3 h-2 w-64 max-w-full overflow-hidden rounded-full bg-ink-700">
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.min(100, (access.used / Math.max(1, access.limit)) * 100)}%` }} />
          </div>
        </div>
        <div className="w-full sm:w-auto">
          <UpgradeButton onPaid={onChange} className="btn-primary w-full sm:w-auto" />
        </div>
      </div>
    </div>
  );
}
