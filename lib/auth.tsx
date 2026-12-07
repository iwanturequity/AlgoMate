'use client';
// Session + profile context. Guests sign in anonymously with a display name; others use an emailed code or a password.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(configured);

  const loadProfile = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      return;
    }
    const sb = supabase();
    const { data } = await sb.from('profiles').select('id, display_name, avatar_url').eq('id', u.id).maybeSingle();
    if (data) {
      setProfile(data as Profile);
      return;
    }
    const name = (u.user_metadata?.display_name as string | undefined) ?? null;
    const { data: created } = await sb.rpc('ensure_profile', { p_display_name: name });
    if (created) setProfile(created as Profile);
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
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'SIGNED_OUT') loadProfile(u).catch(() => {});
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [configured, loadProfile]);

  const signInAsGuest = useCallback(async (name: string) => {
    const sb = supabase();
    const display = name.trim().slice(0, 40) || null;
    const { data, error } = await sb.auth.signInAnonymously({ options: { data: { display_name: display } } });
    if (error) throw error;
    const { data: p, error: pe } = await sb.rpc('ensure_profile', { p_display_name: display });
    if (pe) throw pe;
    setUser(data.user);
    setProfile(p as Profile);
  }, []);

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
    [loadProfile],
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
  }, []);

  const signOut = useCallback(async () => {
    await supabase().auth.signOut();
    setUser(null);
    setProfile(null);
  }, []);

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
