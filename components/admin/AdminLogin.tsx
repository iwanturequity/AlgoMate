'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/supabase';
import { adminFetch, AdminError } from '@/lib/admin';
import { EmailCodeForm } from '@/components/EmailCodeForm';
import { ErrorBox, PageLoader, Spinner } from '@/components/ui';

function safeNext(v: string | null): string {
  return v && v.startsWith('/admin') && !v.startsWith('/admin/login') ? v : '/admin';
}

export function AdminLogin() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const { user, loading, signInWithPassword, signOut } = useAuth();
  const [tab, setTab] = useState<'code' | 'password'>('code');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [check, setCheck] = useState<'idle' | 'checking' | 'denied'>('idle');

  // Signed in: confirm admin access, then go to the portal
  useEffect(() => {
    if (loading || !user) {
      setCheck('idle');
      return;
    }
    let live = true;
    setCheck('checking');
    adminFetch('/api/admin/me')
      .then(() => live && router.replace(next))
      .catch((e: AdminError) => {
        if (!live) return;
        if (e.status === 403) setCheck('denied');
        else {
          setCheck('idle');
          setError(e.message);
        }
      });
    return () => {
      live = false;
    };
  }, [loading, user, next, router]);

  if (loading || check === 'checking') return <PageLoader label="Checking admin access…" />;

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 24, rotateX: 12 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformPerspective: 1000 }}
        className="card relative w-full max-w-sm overflow-hidden p-6 shadow-2xl"
      >
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="relative">
          <motion.div
            animate={{ rotateY: [0, 360] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
            style={{ transformStyle: 'preserve-3d' }}
            className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-fuchsia-500 shadow-glow"
          >
            {check === 'denied' ? <ShieldAlert className="h-7 w-7 text-white" /> : <ShieldCheck className="h-7 w-7 text-white" />}
          </motion.div>

          {check === 'denied' && user ? (
            <div className="text-center">
              <h1 className="text-xl font-semibold text-white">No admin access</h1>
              <p className="mt-2 text-sm text-slate-400">
                <span className="text-slate-200">{user.email ?? 'This guest account'}</span> is not an admin account. Sign out and use the owner account.
              </p>
              <button
                className="btn-primary mt-5 w-full"
                onClick={async () => {
                  await signOut();
                  setCheck('idle');
                }}
              >
                Sign out
              </button>
            </div>
          ) : (
            <>
              <h1 className="text-center text-xl font-semibold text-white">Admin sign in</h1>
              <p className="mb-5 mt-1 text-center text-sm text-slate-400">Use your AlgoMate owner account.</p>

              <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-ink-700 bg-ink-850 p-1" role="tablist">
                {(
                  [
                    ['code', 'Email code'],
                    ['password', 'Password'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={tab === k}
                    onClick={() => {
                      setTab(k);
                      setError(null);
                    }}
                    className={`relative rounded-lg py-1.5 text-sm transition ${tab === k ? 'text-white' : 'text-slate-400 hover:text-white'}`}
                  >
                    {tab === k && <motion.span layoutId="admin-login-tab" className="absolute inset-0 rounded-lg bg-ink-700" />}
                    <span className="relative">{label}</span>
                  </button>
                ))}
              </div>

              {tab === 'code' ? (
                <EmailCodeForm compact onDone={() => {}} />
              ) : (
                <form
                  className="space-y-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy(true);
                    setError(null);
                    try {
                      await signInWithPassword(email, password);
                    } catch (err) {
                      setError(errorText(err));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <div>
                    <label className="label" htmlFor="admin-email">
                      Email
                    </label>
                    <input id="admin-email" type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                  </div>
                  <div>
                    <label className="label" htmlFor="admin-password">
                      Password
                    </label>
                    <input
                      id="admin-password"
                      type="password"
                      className="input"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                    />
                  </div>
                  <button className="btn-primary w-full" disabled={busy}>
                    {busy ? <Spinner /> : <KeyRound className="h-4 w-4" />} Sign in
                  </button>
                </form>
              )}
              {error && (
                <div className="mt-3">
                  <ErrorBox>{error}</ErrorBox>
                </div>
              )}
            </>
          )}
          <p className="mt-6 text-center text-xs text-slate-500">
            <Link href="/" className="hover:text-slate-300">
              ← Back to AlgoMate
            </Link>
          </p>
        </div>
      </motion.div>
    </main>
  );
}
