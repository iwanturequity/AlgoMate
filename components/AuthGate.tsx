'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { UserRound } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { errorText } from '@/lib/supabase';
import { EmailCodeForm } from './EmailCodeForm';
import { ErrorBox, PageLoader, Spinner } from './ui';

export function GuestForm({ onDone, cta = 'Continue as guest' }: { onDone?: () => void; cta?: string }) {
  const { signInAsGuest } = useAuth();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) {
          setError('Please enter a name your partner will see.');
          return;
        }
        setBusy(true);
        setError(null);
        try {
          await signInAsGuest(name);
          onDone?.();
        } catch (err) {
          const msg = errorText(err);
          setError(/anonymous/i.test(msg) ? 'Guest sign-in is turned off right now. Please create an account instead.' : msg);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <label className="label" htmlFor="guest-name">
          Your name
        </label>
        <input
          id="guest-name"
          className="input"
          placeholder="e.g. Priya"
          maxLength={40}
          value={name}
          autoComplete="nickname"
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      <button className="btn-primary w-full" disabled={busy}>
        {busy ? <Spinner /> : <UserRound className="h-4 w-4" />} {cta}
      </button>
    </form>
  );
}

/** Shows a quick sign-in card instead of the children until the user is signed in. */
export function RequireAuth({
  children,
  title = 'Sign in to continue',
  reason,
  preferAccount,
  guestNote,
}: {
  children: ReactNode;
  title?: string;
  reason?: string;
  /** Lead with "create account / sign in" and offer guest mode second. */
  preferAccount?: boolean;
  guestNote?: string;
}) {
  const { user, loading, configured } = useAuth();
  const pathname = usePathname();
  const next = encodeURIComponent(pathname || '/');
  if (!configured) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <ErrorBox>The site is not connected to its database yet (missing Supabase settings). Please try again later.</ErrorBox>
      </div>
    );
  }
  if (loading) return <PageLoader />;
  if (user) return <>{children}</>;
  if (preferAccount) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="card w-full max-w-sm animate-fade-up p-6">
          <h1 className="text-lg font-semibold text-white">{title}</h1>
          {reason && <p className="mt-1 text-sm text-slate-400">{reason}</p>}
          <div className="mt-5">
            <EmailCodeForm onDone={() => {}} compact />
          </div>
          <p className="mt-3 text-center text-xs text-slate-500">
            Prefer a password?{' '}
            <Link className="text-brand-300 hover:underline" href={`/login?mode=signin&next=${next}`}>
              Sign in
            </Link>{' '}
            or{' '}
            <Link className="text-brand-300 hover:underline" href={`/login?mode=signup&next=${next}`}>
              sign up
            </Link>
          </p>
          <div className="my-5 flex items-center gap-3 text-xs text-slate-500">
            <span className="h-px flex-1 bg-ink-700" /> or continue as a guest <span className="h-px flex-1 bg-ink-700" />
          </div>
          {guestNote && <p className="mb-3 text-xs text-slate-400">{guestNote}</p>}
          <GuestForm />
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="card w-full max-w-sm animate-fade-up p-6">
        <h1 className="text-lg font-semibold text-white">{title}</h1>
        <p className="mt-1 text-sm text-slate-400">{reason ?? 'Pick a name and start right away. No email needed.'}</p>
        <div className="mt-5">
          <GuestForm />
        </div>
        <div className="mt-4 text-center text-sm text-slate-400">
          Have an account?{' '}
          <Link className="text-brand-300 hover:underline" href={`/login?next=${next}`}>
            Sign in with email
          </Link>
        </div>
      </div>
    </div>
  );
}
