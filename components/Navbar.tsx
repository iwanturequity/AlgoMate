'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Code2, Crown, LayoutDashboard, ListChecks, LogOut, Menu, ShieldCheck, Users, X } from 'lucide-react';
import { displayName, useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { Avatar } from './ui';

const LINKS = [
  { href: '/problems', label: 'Problems', icon: ListChecks },
  { href: '/match', label: 'Find a partner', icon: Users },
  { href: '/pricing', label: 'Pricing', icon: Crown },
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, loading, isGuest, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
    setMenu(false);
  }, [pathname]);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menu]);

  // Show an "Admin portal" link to the owner (checked by the server when the menu first opens)
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  useEffect(() => {
    setIsAdmin(null);
  }, [user?.id]);
  useEffect(() => {
    if (!menu || isAdmin !== null || !user || isGuest) return;
    let live = true;
    supabase()
      .auth.getSession()
      .then(({ data }) => {
        const token = data.session?.access_token;
        if (!token) return;
        return fetch('/api/admin/me', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' }).then((r) => {
          if (live) setIsAdmin(r.ok);
        });
      })
      .catch(() => {
        if (live) setIsAdmin(false);
      });
    return () => {
      live = false;
    };
  }, [menu, isAdmin, user, isGuest]);

  // The room page is a full-screen workspace with its own header; the admin portal has its own navigation
  const compact = pathname?.startsWith('/room/');
  const name = displayName(profile, user);
  if (pathname?.startsWith('/admin')) return null;

  return (
    <header className={`sticky top-0 z-40 border-b border-ink-700/80 bg-ink-950/80 backdrop-blur ${compact ? 'hidden md:block' : ''}`}>
      <nav className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 shadow-glow">
            <Code2 className="h-4 w-4" />
          </span>
          <span className="tracking-tight">AlgoMate</span>
        </Link>
        <div className="ml-4 hidden items-center gap-1 md:flex">
          {LINKS.map(({ href, label }) => {
            const active = pathname === href || pathname?.startsWith(href + '/');
            return (
              <Link
                key={href}
                href={href}
                className={`rounded-lg px-3 py-1.5 text-sm transition ${active ? 'bg-ink-800 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                {label}
              </Link>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {loading ? (
            <div className="h-8 w-20 animate-pulse rounded-lg bg-ink-800" />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-ink-800" onClick={() => setMenu((m) => !m)}>
                <Avatar id={user.id} name={name} size={28} />
                <span className="hidden max-w-[140px] truncate text-sm text-slate-200 sm:block">{name}</span>
              </button>
              {menu && (
                <div className="absolute right-0 mt-2 w-56 animate-fade-up rounded-xl border border-ink-700 bg-ink-900 p-1 shadow-2xl">
                  <div className="px-3 py-2 text-xs text-slate-400">
                    {isGuest ? 'Guest account (this browser only)' : user.email}
                  </div>
                  <Link href="/dashboard" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-ink-800">
                    <LayoutDashboard className="h-4 w-4" /> Dashboard
                  </Link>
                  {isAdmin && (
                    <Link href="/admin" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-fuchsia-200 hover:bg-ink-800">
                      <ShieldCheck className="h-4 w-4" /> Admin portal
                    </Link>
                  )}
                  {isGuest && (
                    <Link href="/login?upgrade=1" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-ink-800">
                      <Users className="h-4 w-4" /> Create a full account
                    </Link>
                  )}
                  <button
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-300 hover:bg-ink-800"
                    onClick={async () => {
                      await signOut();
                      router.push('/');
                    }}
                  >
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link href={`/login?next=${encodeURIComponent(pathname || '/')}`} className="btn-primary btn-sm px-3">
              Sign in
            </Link>
          )}
          <button className="btn-ghost btn-sm md:hidden" aria-label="Menu" onClick={() => setOpen((o) => !o)}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>
      {open && (
        <div className="border-t border-ink-700 px-4 py-2 md:hidden">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm text-slate-300 hover:bg-ink-800">
              <Icon className="h-4 w-4" /> {label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
