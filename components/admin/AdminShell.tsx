'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Activity, ArrowUpRight, CreditCard, LayoutDashboard, LogOut, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { adminFetch, AdminError } from '@/lib/admin';
import { ErrorBox, PageLoader } from '@/components/ui';

interface Me {
  admin: true;
  role: string;
  email: string | null;
  id: string;
}

const AdminContext = createContext<Me | null>(null);
export function useAdmin(): Me {
  const v = useContext(AdminContext);
  if (!v) throw new Error('useAdmin must be used inside the admin portal');
  return v;
}

const NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/billing', label: 'Billing', icon: CreditCard },
  { href: '/admin/status', label: 'Service status', icon: Activity },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/admin';
  if (pathname === '/admin/login') return <AdminBackdrop>{children}</AdminBackdrop>;
  return <Gate pathname={pathname}>{children}</Gate>;
}

function AdminBackdrop({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-1 flex-col overflow-hidden">
      <div className="pointer-events-none fixed inset-0 -z-0">
        <div className="absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-brand-600/20 blur-[120px]" />
        <div className="absolute -right-40 top-1/3 h-[26rem] w-[26rem] rounded-full bg-fuchsia-600/10 blur-[120px]" />
        <div className="bg-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
      </div>
      <div className="relative flex flex-1 flex-col">{children}</div>
    </div>
  );
}

function Gate({ pathname, children }: { pathname: string; children: ReactNode }) {
  const router = useRouter();
  const { user, loading, configured, signOut } = useAuth();
  const [me, setMe] = useState<Me | null>(null);
  const [state, setState] = useState<'checking' | 'ok' | 'denied' | 'error'>('checking');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    let live = true;
    setState('checking');
    adminFetch<Me>('/api/admin/me')
      .then((m) => {
        if (!live) return;
        setMe(m);
        setState('ok');
      })
      .catch((e: AdminError) => {
        if (!live) return;
        if (e.status === 401) {
          router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
          return;
        }
        setError(e.message);
        setState(e.status === 403 ? 'denied' : 'error');
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user?.id]);

  if (!configured) {
    return (
      <AdminBackdrop>
        <div className="mx-auto max-w-md px-4 py-16">
          <ErrorBox>The site is not connected to its database (missing Supabase settings).</ErrorBox>
        </div>
      </AdminBackdrop>
    );
  }
  if (loading || !user || state === 'checking') {
    return (
      <AdminBackdrop>
        <PageLoader label="Checking admin access…" />
      </AdminBackdrop>
    );
  }
  if (state === 'denied' || state === 'error') {
    return (
      <AdminBackdrop>
        <div className="flex flex-1 items-center justify-center px-4 py-16">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card w-full max-w-sm p-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="text-lg font-semibold text-white">{state === 'denied' ? 'No admin access' : 'Could not open the admin portal'}</h1>
            <p className="mt-2 text-sm text-slate-400">
              {state === 'denied' ? (
                <>
                  You are signed in as <span className="text-slate-200">{user.email ?? 'a guest'}</span>, which is not an admin account.
                </>
              ) : (
                error
              )}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              {state === 'error' ? (
                <button className="btn-primary" onClick={() => window.location.reload()}>
                  Try again
                </button>
              ) : (
                <button
                  className="btn-primary"
                  onClick={async () => {
                    await signOut();
                    router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
                  }}
                >
                  Sign in with another account
                </button>
              )}
              <Link href="/" className="btn-ghost">
                Back to AlgoMate
              </Link>
            </div>
          </motion.div>
        </div>
      </AdminBackdrop>
    );
  }

  return (
    <AdminContext.Provider value={me}>
      <AdminBackdrop>
        <div className="flex min-h-dvh flex-1 flex-col lg:flex-row">
          <aside className="sticky top-0 z-30 border-b border-ink-700/80 bg-ink-950/80 backdrop-blur lg:h-dvh lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
            <div className="flex items-center gap-3 px-4 py-3 lg:px-5 lg:py-5">
              <motion.span
                initial={{ rotateY: -90, opacity: 0 }}
                animate={{ rotateY: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 160, damping: 16 }}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-fuchsia-500 shadow-glow"
              >
                <ShieldCheck className="h-5 w-5 text-white" />
              </motion.span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white">AlgoMate Admin</div>
                <div className="truncate text-[11px] text-slate-500">{me?.email}</div>
              </div>
              <div className="ml-auto flex items-center gap-1 lg:hidden">
                <Link href="/" className="btn-ghost btn-sm" title="View site">
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <button
                  className="btn-ghost btn-sm"
                  title="Sign out"
                  onClick={async () => {
                    await signOut();
                    router.replace('/admin/login');
                  }}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
            <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-3 lg:pb-0">
              {NAV.map(({ href, label, icon: Icon }) => {
                const active = href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`relative flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition ${active ? 'text-white' : 'text-slate-400 hover:text-white'}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="admin-nav"
                        className="absolute inset-0 rounded-xl border border-brand-400/30 bg-gradient-to-r from-brand-500/25 to-fuchsia-500/10"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      />
                    )}
                    <Icon className="relative h-4 w-4" />
                    <span className="relative">{label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="absolute bottom-0 hidden w-full space-y-1 border-t border-ink-700/80 p-3 lg:block">
              <Link href="/" className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-400 hover:bg-ink-800 hover:text-white">
                <ArrowUpRight className="h-4 w-4" /> View site
              </Link>
              <button
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-rose-300 hover:bg-ink-800"
                onClick={async () => {
                  await signOut();
                  router.replace('/admin/login');
                }}
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </aside>
          <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
            <div className="mx-auto max-w-7xl">{children}</div>
          </main>
        </div>
      </AdminBackdrop>
    </AdminContext.Provider>
  );
}
