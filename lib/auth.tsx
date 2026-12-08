'use client';
// Session + profile context. Guests sign in anonymously with a display name; others use an emailed code or a password.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabase';

export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
}

interface AuthValue {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  configured: boolean;
  isGuest: boolean;
  signInAsGuest: (name: string) => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<{ needsConfirmation: boolean }>;
  /** Email a 6-digit sign-in code. Creates the account on first use. */
  sendEmailCode: (email: string, name?: string) => Promise<void>;
  /** Check the emailed code and sign in. */
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  updateName: (name: string) => Promise<void>;
  /** Turn a guest account into a normal one (keeps all progress). */
  upgradeGuest: (email: string, password: string) => Promise<{ needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** The fields the app reads from the user. Supabase sends a fresh user object on every tab focus and
 *  token refresh; keeping the old one when nothing changed avoids re-rendering and refetching the whole app. */
function sameUser(a: User | null, b: User | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.email === b.email &&
    a.is_anonymous === b.is_anonymous &&
    a.new_email === b.new_email &&
    a.email_confirmed_at === b.email_confirmed_at &&
    a.user_metadata?.display_name === b.user_metadata?.display_name
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const [user, setUserState] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(configured);
  // Whose profile is loaded (or loading), so a late answer for an old account is ignored
  const profileFor = useRef<string | null>(null);

  const setUser = useCallback((u: User | null) => {
    setUserState((prev) => (sameUser(prev, u) ? prev : u));
  }, []);

  const loadProfile = useCallback(async (u: User | null) => {
    profileFor.current = u?.id ?? null;
    if (!u) {
      setProfile(null);
      return;
    }
    const sb = supabase();
    const { data } = await sb.from('profiles').select('id, display_name, avatar_url').eq('id', u.id).maybeSingle();
    if (profileFor.current !== u.id) return;
    if (data) {
      setProfile(data as Profile);
      return;
    }
    const name = (u.user_metadata?.display_name as string | undefined) ?? null;
    const { data: created } = await sb.rpc('ensure_profile', { p_display_name: name });
    if (created && profileFor.current === u.id) setProfile(created as Profile);
  }, []);

  useEffect(() => {
    if (!configured) return;
    const sb = supabase();
    let active = true;
    sb.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const u = data.session?.user ?? null;
      setUser(u);
      await loadProfile(u).catch(() => {});
      if (active) setLoading(false);
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      // SIGNED_IN also fires each time the tab gets focus: reload the profile only for a new account
      if (event === 'SIGNED_OUT' || event === 'USER_UPDATED' || (event === 'SIGNED_IN' && profileFor.current !== (u?.id ?? null))) {
        loadProfile(u).catch(() => {});
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [configured, loadProfile, setUser]);

  const signInAsGuest = useCallback(async (name: string) => {
    const sb = supabase();
    const display = name.trim().slice(0, 40) || null;
    const { data, error } = await sb.auth.signInAnonymously({ options: { data: { display_name: display } } });
    if (error) throw error;
    const { data: p, error: pe } = await sb.rpc('ensure_profile', { p_display_name: display });
    if (pe) throw pe;
    profileFor.current = data.user?.id ?? null;
    setUser(data.user);
    setProfile(p as Profile);
  }, [setUser]);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
  }, []);

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    const sb = supabase();
    const display = name.trim().slice(0, 40) || email.split('@')[0];
    const { data, error } = await sb.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: display }, emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) throw error;
    if (data.session) {
      await sb.rpc('ensure_profile', { p_display_name: display });
      return { needsConfirmation: false };
    }
    return { needsConfirmation: true };
  }, []);

  const sendEmailCode = useCallback(async (email: string, name?: string) => {
    const display = name?.trim().slice(0, 40);
    const { error } = await supabase().auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true,
        data: display ? { display_name: display } : undefined,
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) throw error;
  }, []);

  const verifyEmailCode = useCallback(
    async (email: string, code: string) => {
      const { data, error } = await supabase().auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ''), type: 'email' });
      if (error) throw error;
      if (data.user) {
        setUser(data.user);
        await loadProfile(data.user).catch(() => {});
      }
    },
    [loadProfile, setUser],
  );

  const updateName = useCallback(async (name: string) => {
    const { data, error } = await supabase().rpc('ensure_profile', { p_display_name: name.trim().slice(0, 40) });
    if (error) throw error;
    setProfile(data as Profile);
  }, []);

  const upgradeGuest = useCallback(async (email: string, password: string) => {
    const sb = supabase();
    const { data, error } = await sb.auth.updateUser(
      { email: email.trim(), password },
      { emailRedirectTo: `${window.location.origin}/auth/callback` },
    );
    if (error) throw error;
    setUser(data.user);
    return { needsConfirmation: !!data.user?.new_email && data.user.email !== email.trim() };
  }, [setUser]);

  const signOut = useCallback(async () => {
    await supabase().auth.signOut();
    profileFor.current = null;
    setUser(null);
    setProfile(null);
  }, [setUser]);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      profile,
      loading,
      configured,
      isGuest: !!user?.is_anonymous,
      signInAsGuest,
      signInWithPassword,
      signUp,
      sendEmailCode,
      verifyEmailCode,
      updateName,
      upgradeGuest,
      signOut,
    }),
    [user, profile, loading, configured, signInAsGuest, signInWithPassword, signUp, sendEmailCode, verifyEmailCode, updateName, upgradeGuest, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>');
  return v;
}

export function displayName(profile: Profile | null, user: User | null): string {
  return profile?.display_name || (user?.user_metadata?.display_name as string) || user?.email?.split('@')[0] || 'Guest';
}
