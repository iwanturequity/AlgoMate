'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { KeyRound, Mail } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/supabase';
import { GuestForm } from './AuthGate';
import { EmailCodeForm } from './EmailCodeForm';
import { ErrorBox, PageLoader, Spinner } from './ui';

type Mode = 'code' | 'guest' | 'signin' | 'signup';

const TABS = [
  ['code', 'Email code'],
  ['signin', 'Password'],
  ['guest', 'Guest'],
] as const;

function readMode(v: string | null): Mode {
  return v === 'signin' || v === 'signup' || v === 'guest' ? v : 'code';
}

function safeNext(v: string | null): string {
  return v && v.startsWith('/') && !v.startsWith('//') ? v : '/dashboard';
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const upgrade = params.get('upgrade') === '1';
  const { user, isGuest, loading, configured, signInWithPassword, signUp, upgradeGuest } = useAuth();
  const [mode, setMode] = useState<Mode>(readMode(params.get('mode')));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Already signed in (and not upgrading a guest): go on
  useEffect(() => {
    if (!loading && user && !(upgrade && isGuest)) router.replace(next);
  }, [loading, user, upgrade, isGuest, next, router]);

  if (!configured) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <ErrorBox>The site is not connected to its database yet (missing Supabase settings).</ErrorBox>
      </div>
    );
  }
  if (loading || (user && !(upgrade && isGuest))) return <PageLoader />;

  if (upgrade && isGuest) {
    return (
      <Shell
        title="Create your free account"
        subtitle="Add an email and password to your guest account. Everything you did so far stays, and you get 7 free matches."
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              const { needsConfirmation } = await upgradeGuest(email, password);
              if (needsConfirmation) setInfo('Check your inbox and click the link to confirm your email.');
              else router.replace(next);
            } catch (err) {
              setError(errorText(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <EmailFields email={email} setEmail={setEmail} password={password} setPassword={setPassword} newPassword />
          {error && <ErrorBox>{error}</ErrorBox>}
          {info && <div className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">{info}</div>}
          <button className="btn-primary w-full" disabled={busy}>
            {busy && <Spinner />} Save account
          </button>
        </form>
      </Shell>
    );
  }

  return (
    <Shell title="Welcome to AlgoMate" subtitle="Sign in or create a free account. Practice coding interviews with a partner.">
      <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl border border-ink-700 bg-ink-850 p-1" role="tablist">
        {TABS.map(([m, label]) => {
          const active = mode === m || (m === 'signin' && mode === 'signup');
          return (
            <button
              key={m}
              role="tab"
              aria-selected={active}
              onClick={() => {
                setMode(m);
                setError(null);
                setInfo(null);
              }}
              className={`relative rounded-lg py-1.5 text-sm transition ${active ? 'text-white' : 'text-slate-400 hover:text-white'}`}
            >
              {active && (
                <motion.span layoutId="login-tab" className="absolute inset-0 rounded-lg bg-ink-700" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
              )}
              <span className="relative">{label}</span>
            </button>
          );
        })}
      </div>

      {mode === 'code' ? (
        <EmailCodeForm onDone={() => router.replace(next)} />
      ) : mode === 'guest' ? (
        <>
          <GuestForm onDone={() => router.replace(next)} />
          <p className="mt-3 text-center text-xs text-slate-500">
            Guests can practise solo and invite friends. Matchmaking needs a free account (7 free matches). You can add an email later.
          </p>
        </>
      ) : (
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            setInfo(null);
            try {
              if (mode === 'signin') {
                await signInWithPassword(email, password);
                router.replace(next);
              } else {
                const { needsConfirmation } = await signUp(email, password, name);
                if (needsConfirmation) setInfo('Account created. Check your inbox and click the confirmation link, then sign in.');
                else router.replace(next);
              }
            } catch (err) {
              const msg = errorText(err);
              setError(/email not confirmed/i.test(msg) ? 'Please confirm your email first (check your inbox).' : msg);
            } finally {
              setBusy(false);
            }
          }}
        >
          {mode === 'signup' && (
            <div>
              <label className="label" htmlFor="name">
                Name
              </label>
              <input id="name" className="input" value={name} maxLength={40} required onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </div>
          )}
          <EmailFields email={email} setEmail={setEmail} password={password} setPassword={setPassword} newPassword={mode === 'signup'} />
          {error && <ErrorBox>{error}</ErrorBox>}
          {info && <div className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">{info}</div>}
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? <Spinner /> : mode === 'signin' ? <KeyRound className="h-4 w-4" /> : <Mail className="h-4 w-4" />}{' '}
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
          <p className="text-center text-xs text-slate-500">
            {mode === 'signin' ? 'New here? ' : 'Already have an account? '}
            <button
              type="button"
              className="text-brand-300 hover:underline"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setError(null);
                setInfo(null);
              }}
            >
              {mode === 'signin' ? 'Create an account with a password' : 'Sign in'}
            </button>
            {mode === 'signin' && (
              <>
                {' · '}
                <button type="button" className="text-brand-300 hover:underline" onClick={() => setMode('code')}>
                  Forgot it? Use an email code
                </button>
              </>
            )}
          </p>
        </form>
      )}
    </Shell>
  );
}

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="relative flex flex-1 items-center justify-center px-4 py-12">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_70%)]" />
      <div className="card relative w-full max-w-sm animate-fade-up p-6">
        <h1 className="text-xl font-semibold text-white">{title}</h1>
        <p className="mb-5 mt-1 text-sm text-slate-400">{subtitle}</p>
        {children}
        <p className="mt-6 text-center text-xs text-slate-500">
          <Link href="/" className="hover:text-slate-300">
            ← Back to home
          </Link>
        </p>
      </div>
    </main>
  );
}

function EmailFields({
  email,
  setEmail,
  password,
  setPassword,
  newPassword,
}: {
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  newPassword?: boolean;
}) {
  return (
    <>
      <div>
        <label className="label" htmlFor="email">
          Email
        </label>
        <input id="email" type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          className="input"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={newPassword ? 'new-password' : 'current-password'}
        />
      </div>
    </>
  );
}
