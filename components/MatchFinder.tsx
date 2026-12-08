'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Crown, Link2, Lock, Search, Users, X } from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { useAuth } from '@/lib/auth';
import { errorText, supabase } from '@/lib/supabase';
import { LANGUAGES, type LangId } from '@/lib/languages';
import { getSavedLanguage, saveLanguage, useNow } from '@/lib/hooks';
import { formatDuration } from '@/lib/format';
import { preloadEditor } from '@/lib/editor-preload';
import { FREE_MATCHES, PRO_PRICE_INR, useMatchAccess } from '@/lib/billing';
import { FeatureList, GuestUpgradeForm, MatchAllowance, PRO_FEATURES, UpgradeButton } from './Billing';
import { ErrorBox, PageLoader, Spinner } from './ui';

type Diff = 'any' | 'easy' | 'medium' | 'hard';
const HEARTBEAT_MS = 3000;

export function MatchFinder() {
  const router = useRouter();
  const { user, isGuest } = useAuth();
  const { access, loading: accessLoading, reload } = useMatchAccess(!isGuest);
  const [blockedGuest, setBlockedGuest] = useState(false);
  const [difficulty, setDifficulty] = useState<Diff>('any');
  const [language, setLanguage] = useState<LangId>('python');
  const [searching, setSearching] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const [waiting, setWaiting] = useState<number | null>(null);
  const [online, setOnline] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [matched, setMatched] = useState(false);
  const [creating, setCreating] = useState(false);
  const searchingRef = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const channel = useRef<RealtimeChannel | null>(null);
  const busy = useRef(false);
  const now = useNow(1000);

  useEffect(() => setLanguage(getSavedLanguage()), []);
  // A match opens the shared editor: have it downloaded by then (right away once searching)
  useEffect(() => preloadEditor({ now: searching }), [searching]);

  // People waiting right now (refreshed while idle)
  useEffect(() => {
    if (searching) return;
    let active = true;
    const load = () =>
      supabase()
        .rpc('queue_size')
        .then(({ data }) => {
          if (active && typeof data === 'number') setOnline(data);
        });
    load();
    const t = setInterval(load, 10000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [searching]);

  const goToRoom = useCallback(
    (roomId: string) => {
      searchingRef.current = false;
      setMatched(true);
      if (timer.current) clearTimeout(timer.current);
      router.push(`/room/${roomId}`);
    },
    [router],
  );

  const stopSearching = useCallback(() => {
    searchingRef.current = false;
    setSearching(false);
    if (timer.current) clearTimeout(timer.current);
    if (channel.current) {
      void supabase().removeChannel(channel.current);
      channel.current = null;
    }
  }, []);

  const beat = useCallback(async () => {
    if (!searchingRef.current || busy.current) return;
    busy.current = true;
    try {
      const { data, error } = await supabase().rpc('match_heartbeat', { p_difficulty: difficulty, p_language: language });
      if (!searchingRef.current) return;
      if (error) {
        setError(errorText(error, 'Matchmaking hiccup. Still trying…'));
      } else if (data?.status === 'matched' && data.room_id) {
        goToRoom(data.room_id as string);
        return;
      } else if (data?.status === 'guest') {
        stopSearching();
        setBlockedGuest(true);
        return;
      } else if (data?.status === 'limit') {
        stopSearching();
        // A renewal may not have reached us yet: re-check with the payment service once
        const a = await reload(true);
        if (a?.subscribed) setError('Your Pro plan was refreshed. Press Find a partner again.');
        return;
      } else {
        setError(null);
        setWaiting(typeof data?.waiting === 'number' ? data.waiting : null);
      }
    } catch {
      setError('Network problem. Still trying…');
    } finally {
      busy.current = false;
    }
    if (searchingRef.current) timer.current = setTimeout(beat, HEARTBEAT_MS);
  }, [difficulty, language, goToRoom, stopSearching, reload]);

  const stopListening = () => {
    if (channel.current) {
      void supabase().removeChannel(channel.current);
      channel.current = null;
    }
  };

  const start = async () => {
    if (!user) return;
    setError(null);
    setMatched(false);
    saveLanguage(language);
    searchingRef.current = true;
    setSearching(true);
    setStartedAt(Date.now());
    // Get notified the moment someone pairs with us
    const ch = supabase()
      .channel(`queue:${user.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'match_queue', filter: `user_id=eq.${user.id}` }, (payload) => {
        const row = payload.new as { matched_room_id?: string | null };
        if (row?.matched_room_id && searchingRef.current) {
          if (timer.current) clearTimeout(timer.current);
          void beat();
        }
      })
      .subscribe();
    channel.current = ch;
    void beat();
  };

  const cancel = async () => {
    searchingRef.current = false;
    setSearching(false);
    if (timer.current) clearTimeout(timer.current);
    stopListening();
    const { data } = await supabase().rpc('leave_match');
    // Someone may have paired with us at the last moment
    if (data?.status === 'matched' && data.room_id) goToRoom(data.room_id as string);
  };

  // Leave the queue when the page closes
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
      stopListening();
      if (searchingRef.current) {
        searchingRef.current = false;
        void supabase().rpc('leave_match');
      }
    };
  }, []);

  const inviteFriend = async () => {
    setCreating(true);
    setError(null);
    const { data, error } = await supabase().rpc('create_room', { p_problem_slug: null, p_language: language });
    if (error || !data) {
      setCreating(false);
      setError(errorText(error, 'Could not create a room.'));
      return;
    }
    router.push(`/room/${data}?invite=1`);
  };

  const inviteButton = (
    <>
      <div className="my-6 flex items-center gap-3 text-xs text-slate-500">
        <span className="h-px flex-1 bg-ink-700" /> or <span className="h-px flex-1 bg-ink-700" />
      </div>
      <button className="btn-secondary w-full" onClick={inviteFriend} disabled={creating}>
        {creating ? <Spinner /> : <Link2 className="h-4 w-4" />} Invite a friend with a link
      </button>
      <p className="mt-2 text-center text-xs text-slate-500">Invite links are always free.</p>
    </>
  );

  const shell = (children: React.ReactNode) => (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-12">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_70%)]" />
      <div className="relative w-full max-w-md">
        <div className="card animate-fade-up p-6 sm:p-8">{children}</div>
      </div>
    </main>
  );

  // Guests: matchmaking needs an account
  if (!searching && (isGuest || blockedGuest || access?.guest)) {
    return shell(
      <>
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300">
          <Lock className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-xl font-semibold text-white">Matchmaking needs a free account</h1>
        <p className="mt-1 text-sm text-slate-400">
          Guests can practise solo and invite friends with a link. Add an email and password to get {FREE_MATCHES} free matches. Everything you did as a
          guest stays.
        </p>
        <div className="mt-5">
          <GuestUpgradeForm
            onDone={() => {
              setBlockedGuest(false);
              void reload();
            }}
          />
        </div>
        {error && (
          <div className="mt-4">
            <ErrorBox>{error}</ErrorBox>
          </div>
        )}
        {inviteButton}
      </>,
    );
  }

  if (!searching && accessLoading) return <PageLoader label="Checking your plan…" />;

  // Free matches used up
  if (!searching && access && !access.subscribed && access.remaining <= 0) {
    return shell(
      <>
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-300/15 text-amber-300">
          <Crown className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-xl font-semibold text-white">You have used your {access.limit} free matches</h1>
        <p className="mt-1 text-sm text-slate-400">
          Get Pro for ₹{PRO_PRICE_INR}/month to keep matching with new partners. Solo practice and invite links stay free.
        </p>
        <div className="mt-5">
          <FeatureList items={PRO_FEATURES} />
        </div>
        <div className="mt-6">
          <UpgradeButton onPaid={() => void reload(true)} />
        </div>
        <p className="mt-3 text-center text-xs text-slate-500">
          <Link href="/pricing" className="hover:text-slate-300">
            Compare plans
          </Link>
        </p>
        {error && (
          <div className="mt-4">
            <ErrorBox>{error}</ErrorBox>
          </div>
        )}
        {inviteButton}
      </>,
    );
  }

  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-12">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_70%)]" />
      <div className="relative w-full max-w-md">
        <div className="card animate-fade-up p-6 sm:p-8">
          {!searching ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h1 className="text-2xl font-semibold text-white">Find a coding partner</h1>
                {access && <MatchAllowance access={access} />}
              </div>
              <p className="mt-1 text-sm text-slate-400">
                We pair you with the next person looking, open a shared editor with a problem, and you can talk over video and chat.
              </p>
              <div className="mt-6">
                <span className="label">Difficulty</span>
                <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-ink-700 bg-ink-850 p-1">
                  {(['any', 'easy', 'medium', 'hard'] as const).map((d) => (
                    <button
                      key={d}
                      onClick={() => setDifficulty(d)}
                      className={`rounded-lg py-2 text-sm capitalize transition ${difficulty === d ? 'bg-brand-500 text-white shadow-glow' : 'text-slate-400 hover:text-white'}`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-4">
                <label className="label" htmlFor="lang">
                  Preferred language
                </label>
                <select id="lang" className="input" value={language} onChange={(e) => setLanguage(e.target.value as LangId)}>
                  {LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
              {error && (
                <div className="mt-4">
                  <ErrorBox>{error}</ErrorBox>
                </div>
              )}
              <button className="btn-primary mt-6 w-full py-3 text-base" onClick={start}>
                <Search className="h-4 w-4" /> Find a partner
              </button>
              <div className="mt-3 text-center text-xs text-slate-500">
                {online === null ? ' ' : online === 0 ? 'Nobody is waiting right now. Start searching and you will be first in line.' : `${online} ${online === 1 ? 'person is' : 'people are'} waiting right now`}
              </div>
              {access && !access.subscribed && access.remaining <= 2 && (
                <p className="mt-2 text-center text-xs text-slate-500">
                  Want more?{' '}
                  <Link href="/pricing" className="text-brand-300 hover:underline">
                    Pro is ₹{PRO_PRICE_INR}/month
                  </Link>{' '}
                  for unlimited matches.
                </p>
              )}
              {inviteButton}
            </>
          ) : (
            <div className="flex flex-col items-center py-4 text-center">
              <div className="relative flex h-24 w-24 items-center justify-center">
                <span className="absolute inset-0 animate-pulse-ring rounded-full bg-brand-500/30" />
                <span className="absolute inset-0 animate-pulse-ring rounded-full bg-brand-500/20 [animation-delay:0.8s]" />
                <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-brand-500 shadow-glow">
                  <Users className="h-7 w-7 text-white" />
                </span>
              </div>
              <h2 className="mt-6 text-xl font-semibold text-white">{matched ? 'Partner found! Opening the room…' : 'Looking for a partner…'}</h2>
              <p className="mt-1 text-sm text-slate-400">
                {difficulty === 'any' ? 'Any difficulty' : `${difficulty[0].toUpperCase()}${difficulty.slice(1)} problems`} · {LANGUAGES.find((l) => l.id === language)?.label}
              </p>
              <div className="mt-4 font-mono text-2xl tabular-nums text-slate-200">{formatDuration((now - startedAt) / 1000)}</div>
              {waiting !== null && waiting > 1 && <div className="mt-1 text-xs text-slate-500">{waiting} people in the queue</div>}
              {error && <div className="mt-3 text-xs text-amber-300">{error}</div>}
              <p className="mt-4 max-w-xs text-xs text-slate-500">Keep this tab open. If nobody shows up, invite a friend with a link instead.</p>
              {!matched && (
                <button className="btn-secondary mt-6" onClick={cancel}>
                  <X className="h-4 w-4" /> Cancel
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
