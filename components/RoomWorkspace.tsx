'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Clock, Copy, FileText, Link2, LogOut, MessageSquare, Repeat, Video as VideoIcon, Wifi, WifiOff } from 'lucide-react';
import { displayName, useAuth } from '@/lib/auth';
import { RoomConnection, type ChatMessage, type Peer, type RoomEvent } from '@/lib/collab/room-connection';
import { VideoCall } from '@/lib/rtc';
import { isLangId, starterCode, type LangId } from '@/lib/languages';
import { loadProblem, type Problem } from '@/lib/problems';
import { runCode, VERDICT_LABEL, type RunResult } from '@/lib/api';
import { errorText, supabase } from '@/lib/supabase';
import { colorFor, formatDuration } from '@/lib/format';
import { copyText, saveLanguage, useMediaQuery, useNow } from '@/lib/hooks';
import { preloadEditor } from '@/lib/editor-preload';
import { CodeEditor, type CodeEditorHandle } from './CodeEditor';
import { EditorToolbar } from './EditorToolbar';
import { ProblemStatement } from './ProblemStatement';
import { ResultPanel, parseCustom, type CustomCase } from './ResultPanel';
import { ChatPanel } from './ChatPanel';
import { VideoPanel } from './VideoPanel';
import { ProblemPicker, type PickResult } from './ProblemPicker';
import { Split } from './Split';
import { Avatar, ErrorBox, Modal, PageLoader, Spinner } from './ui';

interface RoomRow {
  id: string;
  mode: 'match' | 'private';
  problem_slug: string;
  language: string;
  status: 'active' | 'ended';
  created_at: string;
  created_by: string;
}

interface Member {
  user_id: string;
  name: string;
}

interface Toast {
  id: number;
  text: string;
}

const JOIN_ERRORS: Record<string, string> = {
  not_found: 'This room does not exist. Check the link or start a new session.',
  ended: 'This session has ended.',
  full: 'This room already has two people.',
};

/** The partner's Run/Submit locks the buttons for at most this long if their result never arrives. */
const REMOTE_RUN_TIMEOUT_MS = 80_000;
/** A partner who comes back within this time (a network blip) gets no "left"/"joined" toasts. */
const AWAY_GRACE_MS = 6000;
const MAX_SHARED_RESULT = 60_000;

function clip(v: unknown, max = 2000): unknown {
  if (v === undefined) return v;
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  if (s === undefined || s.length <= max) return v;
  return `${s.slice(0, max)}… (cut, ${s.length.toLocaleString()} characters in total)`;
}

/** Huge outputs can be too big for one realtime message; send the partner a trimmed copy. */
function shareable(r: RunResult | null): RunResult | null {
  if (!r || JSON.stringify(r).length <= MAX_SHARED_RESULT) return r;
  return {
    ...r,
    compileError: clip(r.compileError, 4000) as string | undefined,
    runtimeError: clip(r.runtimeError, 4000) as string | undefined,
    cases: r.cases.slice(0, 20).map((c) => ({
      ...c,
      input: (JSON.stringify(c.input).length > 2000 ? [clip(c.input)] : c.input) as unknown[],
      expected: clip(c.expected),
      output: clip(c.output),
      stdout: clip(c.stdout) as string | undefined,
      error: clip(c.error) as string | undefined,
    })),
  };
}

function byTime(a: ChatMessage, b: ChatMessage) {
  return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0;
}

export function RoomWorkspace({ roomId }: { roomId: string }) {
  const router = useRouter();
  const search = useSearchParams();
  const { user, profile } = useAuth();
  const selfId = user!.id;
  const selfName = displayName(profile, user);
  const selfColor = colorFor(selfId);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const wide = useMediaQuery('(min-width: 1280px)');
  const now = useNow(1000);

  const [phase, setPhase] = useState<'joining' | 'ready' | 'error'>('joining');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [conn, setConn] = useState<RoomConnection | null>(null);
  const [connStatus, setConnStatus] = useState<string>('connecting');
  const [peers, setPeers] = useState<Peer[]>([]);
  const [slug, setSlug] = useState<string | null>(null);
  const [lang, setLang] = useState<LangId>('python');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [problemError, setProblemError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [resultNote, setResultNote] = useState<string | null>(null);
  const [running, setRunning] = useState<'run' | 'submit' | null>(null);
  // The partner's run is tracked apart from ours, so a result lost on the way can never lock our buttons
  const [remoteRun, setRemoteRun] = useState<{ by: string; name: string; mode: 'run' | 'submit' } | null>(null);
  const [runningLabel, setRunningLabel] = useState<string | undefined>();
  const [runError, setRunError] = useState<string | null>(null);
  const [tab, setTab] = useState<'cases' | 'result'>('cases');
  const [custom, setCustom] = useState<CustomCase[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [ended, setEnded] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [mobileTab, setMobileTab] = useState<'problem' | 'code' | 'result' | 'chat'>('code');
  const [sideTab, setSideTab] = useState<'problem' | 'chat'>('problem');
  const [unread, setUnread] = useState(0);
  const editorRef = useRef<CodeEditorHandle>(null);
  const partnerIdRef = useRef<string | null>(null);
  const peersRef = useRef<Peer[]>([]);
  const toastId = useRef(0);
  const chatVisibleRef = useRef(false);
  const busy = running ?? remoteRun?.mode ?? null;
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;
  const runLock = useRef(false);

  // Start downloading the editor while the room is still joining
  useEffect(() => preloadEditor({ now: true }), []);

  const toast = useCallback((text: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-3), { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  const loadMembers = useCallback(async () => {
    const { data } = await supabase().from('room_participants').select('user_id, joined_at, profiles(display_name)').eq('room_id', roomId).order('joined_at');
    if (!data) return;
    setMembers(
      data.map((r) => {
        const p = r.profiles as unknown as { display_name?: string } | { display_name?: string }[] | null;
        const name = Array.isArray(p) ? p[0]?.display_name : p?.display_name;
        return { user_id: r.user_id as string, name: name || 'Guest' };
      }),
    );
  }, [roomId]);

  const connRef = useRef<RoomConnection | null>(null);
  // One video call object per room page
  const call = useMemo(
    () =>
      new VideoCall(
        selfId,
        () => partnerIdRef.current,
        (data) => connRef.current?.send({ type: 'rtc', from: selfId, data }),
      ),
    [selfId],
  );

  // ---- join + connect -------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    let connection: RoomConnection | null = null;
    (async () => {
      const sb = supabase();
      const { data: joined, error } = await sb.rpc('join_room', { p_room_id: roomId });
      if (cancelled) return;
      if (error || !joined?.ok) {
        setJoinError(JOIN_ERRORS[joined?.error as string] ?? errorText(error, 'Could not join this room.'));
        setPhase('error');
        return;
      }
      const [{ data: roomRow, error: roomErr }, { data: msgs }] = await Promise.all([
        sb.from('rooms').select('id, mode, problem_slug, language, status, created_at, created_by').eq('id', roomId).single(),
        // The newest 300 (oldest first would show the start of a long chat and miss the latest)
        sb.from('messages').select('id, user_id, content, created_at').eq('room_id', roomId).order('created_at', { ascending: false }).limit(300),
      ]);
      if (cancelled) return;
      if (roomErr || !roomRow) {
        setJoinError(errorText(roomErr, 'Could not load this room.'));
        setPhase('error');
        return;
      }
      await loadMembers();
      if (cancelled) return;
      const r = roomRow as RoomRow;
      setRoom(r);
      setMessages((msgs ?? []).map((m) => ({ ...(m as Omit<ChatMessage, 'name'>), name: '' })).reverse());

      connection = new RoomConnection(roomId, { userId: selfId, name: selfName, color: selfColor });
      connRef.current = connection;
      try {
        await connection.connect();
      } catch {
        // realtime problems show as "reconnecting"; the page still works for solo editing
      }
      if (cancelled) return;
      const meta = connection.doc.getMap<string>('meta');
      const syncMeta = () => {
        const s = meta.get('slug') || r.problem_slug;
        const l = meta.get('language');
        setSlug(s);
        setLang(isLangId(l) ? l : isLangId(r.language) ? r.language : 'python');
      };
      syncMeta();
      meta.observe(syncMeta);
      setConn(connection);
      setPhase('ready');
      if (search.get('invite') === '1' && r.mode === 'private') setInviteOpen(true);
    })();
    return () => {
      cancelled = true;
      call.stop();
      if (connection) void connection.destroy();
      connRef.current = null;
      setConn(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, selfId]);

  // Chat messages sent while our connection was down only reach us through the database
  const refreshMessages = useCallback(async () => {
    const { data } = await supabase()
      .from('messages')
      .select('id, user_id, content, created_at')
      .eq('room_id', roomId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (!data?.length) return;
    const known = new Set(messagesRef.current.map((x) => x.id));
    const fresh = data.filter((x) => !known.has(x.id as string)).map((x) => ({ ...(x as Omit<ChatMessage, 'name'>), name: '' }));
    if (!fresh.length) return;
    if (!chatVisibleRef.current) setUnread((n) => n + fresh.length);
    setMessages((m) => {
      const ids = new Set(m.map((x) => x.id));
      return [...m, ...fresh.filter((x) => !ids.has(x.id))].sort(byTime);
    });
  }, [roomId]);

  // ---- status, presence and events -----------------------------------------------------
  useEffect(() => {
    if (!conn) return;
    let wasConnected = conn.status === 'connected';
    let lastStatus = conn.status;
    const awayTimers = new Map<string, ReturnType<typeof setTimeout>>();
    const onChange = () => {
      setConnStatus(conn.status);
      if (conn.status !== lastStatus) {
        const back = conn.status === 'connected' && wasConnected && lastStatus !== 'connected';
        lastStatus = conn.status;
        if (conn.status === 'connected') wasConnected = true;
        if (back) {
          // Back after a drop: anything sent meanwhile may be lost, so catch up
          setRemoteRun(null);
          void refreshMessages();
          call.announce();
        }
      }
      const before = peersRef.current;
      const after = conn.peers;
      peersRef.current = after;
      setPeers(after);
      const others = after.filter((p) => p.userId !== selfId);
      partnerIdRef.current = others[0]?.userId ?? null;
      for (const p of others) {
        if (!before.some((b) => b.userId === p.userId)) {
          const blip = awayTimers.get(p.userId);
          if (blip) {
            clearTimeout(blip);
            awayTimers.delete(p.userId);
          } else {
            toast(`${p.name} joined`);
          }
          setInviteOpen(false);
          setMembers((m) => (m.some((x) => x.user_id === p.userId) ? m : [...m, { user_id: p.userId, name: p.name }]));
          // tell a (re)joining partner that our call is open
          call.announce();
        }
      }
      for (const b of before) {
        if (b.userId !== selfId && !after.some((p) => p.userId === b.userId)) {
          if (!awayTimers.has(b.userId)) {
            awayTimers.set(
              b.userId,
              setTimeout(() => {
                awayTimers.delete(b.userId);
                toast(`${b.name} left`);
              }, AWAY_GRACE_MS),
            );
          }
          setRemoteRun((r) => (r?.by === b.userId ? null : r));
          call.partnerOffline();
        }
      }
    };
    onChange();
    const offChange = conn.onChange(onChange);
    const offEvent = conn.onEvent((e: RoomEvent) => {
      switch (e.type) {
        case 'chat':
          setMessages((m) => (m.some((x) => x.id === e.message.id) ? m : [...m, e.message].sort(byTime)));
          if (!chatVisibleRef.current) setUnread((n) => n + 1);
          break;
        case 'run-start':
          setRemoteRun({ by: e.by, name: e.name, mode: e.mode });
          setRunningLabel(`${e.name} is ${e.mode === 'submit' ? 'submitting' : 'running'}…`);
          setRunError(null);
          setTab('result');
          break;
        case 'run-result':
          setRemoteRun(null);
          setResult(e.result);
          setRunError(e.error ?? null);
          setResultNote(`${e.name} ${e.mode === 'submit' ? 'submitted' : 'ran'} the code`);
          setTab('result');
          if (e.mode === 'submit' && e.result) toast(`${e.name} submitted: ${VERDICT_LABEL[e.result.verdict]}`);
          break;
        case 'problem':
          toast(`${e.name} changed the problem`);
          setResult(null);
          setCustom([]);
          break;
        case 'rtc':
          if (e.from !== selfId) void call.handle(e.data, e.from);
          break;
        case 'ended':
          setEnded(`${e.name} ended the session.`);
          break;
      }
    });
    return () => {
      offChange();
      offEvent();
      awayTimers.forEach((t) => clearTimeout(t));
    };
  }, [conn, selfId, call, toast, refreshMessages]);

  // A partner's run whose result never arrives (they lost connection, closed the tab) must not
  // keep our Run and Submit buttons locked
  useEffect(() => {
    if (!remoteRun) return;
    const t = setTimeout(() => {
      setRemoteRun(null);
      setRunError(`${remoteRun.name}'s ${remoteRun.mode === 'submit' ? 'submission' : 'run'} did not report back (their connection may have dropped). You can run the code again.`);
    }, REMOTE_RUN_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [remoteRun]);

  // ---- problem for the current slug ----------------------------------------------------
  useEffect(() => {
    if (!slug) return;
    let active = true;
    setProblemError(null);
    loadProblem(slug)
      .then((p) => {
        if (active) setProblem(p);
      })
      .catch((e) => {
        if (active) setProblemError(errorText(e));
      });
    return () => {
      active = false;
    };
  }, [slug]);

  // ---- chat visibility (for the unread badge) -------------------------------------------
  const chatVisible = desktop ? wide || sideTab === 'chat' : mobileTab === 'chat';
  useEffect(() => {
    chatVisibleRef.current = chatVisible;
    if (chatVisible) setUnread(0);
  }, [chatVisible]);

  // Fill in names for chat messages loaded from the database
  const nameOf = useCallback(
    (id: string) => (id === selfId ? selfName : members.find((m) => m.user_id === id)?.name ?? peers.find((p) => p.userId === id)?.name ?? 'Partner'),
    [members, peers, selfId, selfName],
  );
  const shownMessages = useMemo(() => messages.map((m) => (m.name ? m : { ...m, name: nameOf(m.user_id) })), [messages, nameOf]);

  const partner = members.find((m) => m.user_id !== selfId) ?? null;
  const partnerPeer = peers.find((p) => p.userId !== selfId) ?? null;
  const partnerName = partnerPeer?.name ?? partner?.name ?? null;
  const partnerOnline = !!partnerPeer;

  // ---- actions ---------------------------------------------------------------------------
  const sendChat = async (text: string) => {
    if (!conn) return;
    setChatError(null);
    const { data, error } = await supabase().from('messages').insert({ room_id: roomId, content: text }).select('id, user_id, content, created_at').single();
    if (error || !data) {
      setChatError(errorText(error, 'Message not sent.'));
      throw error ?? new Error('not sent');
    }
    const msg: ChatMessage = { ...(data as Omit<ChatMessage, 'name'>), name: selfName };
    setMessages((m) => (m.some((x) => x.id === msg.id) ? m : [...m, msg]));
    conn.send({ type: 'chat', message: msg });
  };

  const codeKey = slug ? `room/${slug}/${lang}` : '';

  const run = async (mode: 'run' | 'submit') => {
    if (!conn || !problem || busy || problem.slug !== slug) return;
    let customTests: unknown[][] | undefined;
    if (mode === 'run' && custom.length) {
      try {
        customTests = parseCustom(problem, custom);
      } catch (e) {
        setRunError((e as Error).message);
        setResult(null);
        setTab('result');
        setMobileTab('result');
        return;
      }
    }
    // A fast double click (or Ctrl+Enter twice) must not start two runs
    if (runLock.current) return;
    runLock.current = true;
    const code = conn.doc.getText(codeKey).toString();
    setRunning(mode);
    setRunningLabel(mode === 'submit' ? 'Checking all tests…' : 'Running examples…');
    setRunError(null);
    setResultNote(null);
    setTab('result');
    setMobileTab('result');
    conn.send({ type: 'run-start', by: selfId, name: selfName, mode });
    try {
      const r = await runCode({ slug: problem.slug, language: lang, code, mode, customTests, roomId });
      setResult(r);
      conn.send({ type: 'run-result', by: selfId, name: selfName, mode, result: shareable(r) });
    } catch (e) {
      const msg = errorText(e);
      setResult(null);
      setRunError(msg);
      conn.send({ type: 'run-result', by: selfId, name: selfName, mode, result: null, error: msg });
    } finally {
      runLock.current = false;
      setRunning(null);
    }
  };

  const changeLanguage = (l: LangId) => {
    if (!conn) return;
    conn.doc.getMap<string>('meta').set('language', l);
    saveLanguage(l);
  };

  const pick = async (p: PickResult) => {
    if (!conn) return;
    setPicking(true);
    const { data, error } = await supabase().rpc('set_room_problem', {
      p_room_id: roomId,
      p_problem_slug: 'slug' in p ? p.slug : null,
      p_difficulty: 'random' in p ? p.random : null,
    });
    setPicking(false);
    if (error || !data) {
      toast(errorText(error, 'Could not change the problem.'));
      return;
    }
    conn.doc.getMap<string>('meta').set('slug', data as string);
    conn.send({ type: 'problem', slug: data as string, by: selfId, name: selfName });
    setResult(null);
    setCustom([]);
    setPickerOpen(false);
  };

  const endSession = async () => {
    if (!window.confirm('End this session for both of you?')) return;
    await supabase().rpc('end_room', { p_room_id: roomId });
    conn?.send({ type: 'ended', by: selfId, name: selfName });
    call.stop();
    router.push('/dashboard');
  };

  const inviteUrl = typeof window !== 'undefined' ? `${window.location.origin}/room/${roomId}` : '';
  const copyInvite = async () => {
    if (await copyText(inviteUrl)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // ---- render ----------------------------------------------------------------------------
  if (phase === 'error') {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16 text-center">
        <ErrorBox>{joinError}</ErrorBox>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/match" className="btn-primary">
            Find a partner
          </Link>
          <Link href="/problems" className="btn-secondary">
            Practice alone
          </Link>
        </div>
      </div>
    );
  }
  if (phase === 'joining' || !conn || !room) return <PageLoader label="Joining the room…" />;

  const elapsed = formatDuration((now - new Date(room.created_at).getTime()) / 1000);
  const ready = !!problem && problem.slug === slug;
  const seed = ready ? starterCode(lang, problem.signature) : '';

  const statement = (
    <div className="h-full overflow-y-auto bg-ink-900">
      {problemError ? (
        <div className="p-4">
          <ErrorBox>{problemError}</ErrorBox>
        </div>
      ) : ready ? (
        <ProblemStatement problem={problem} />
      ) : (
        <PageLoader label="Loading problem…" />
      )}
    </div>
  );

  const editor = (
    <div className="flex h-full min-h-0 flex-col">
      <EditorToolbar
        language={lang}
        onLanguage={changeLanguage}
        onReset={() => {
          if (window.confirm('Replace the shared code with the starter code? Your partner will see this too.')) editorRef.current?.replaceAll(seed);
        }}
        onRun={() => run('run')}
        onSubmit={() => run('submit')}
        running={busy}
        disabled={!ready}
      >
        <button className="btn-ghost btn-sm" onClick={() => setPickerOpen(true)} title="Pick another problem">
          <Repeat className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Change problem</span>
        </button>
      </EditorToolbar>
      <div className="min-h-0 flex-1">
        {ready ? (
          <CodeEditor
            ref={editorRef}
            key={codeKey}
            language={lang}
            path={codeKey}
            collab={{ doc: conn.doc, awareness: conn.awareness, seed }}
            onRun={() => run('run')}
            onSubmit={() => run('submit')}
          />
        ) : (
          <PageLoader label="Loading editor…" />
        )}
      </div>
    </div>
  );

  const console_ = ready ? (
    <ResultPanel
      problem={problem}
      result={result}
      running={!!busy}
      runningLabel={runningLabel}
      error={runError}
      resultNote={resultNote}
      custom={custom}
      setCustom={setCustom}
      tab={tab}
      setTab={setTab}
    />
  ) : (
    <div className="h-full bg-ink-900" />
  );

  const chat = <ChatPanel messages={shownMessages} selfId={selfId} onSend={sendChat} error={chatError} />;
  const video = <VideoPanel call={call} partnerName={partnerName} partnerOnline={partnerOnline} />;

  const sidebar = (
    <div className="flex h-full min-h-0 flex-col border-l border-ink-700 bg-ink-900">
      <div className="shrink-0 border-b border-ink-700">{video}</div>
      <div className="panel-title">
        <MessageSquare className="h-3.5 w-3.5" /> Chat
      </div>
      <div className="min-h-0 flex-1">{chat}</div>
    </div>
  );

  const header = (
    <div className="flex h-12 shrink-0 items-center gap-2 border-b border-ink-700 bg-ink-950 px-2 sm:px-3">
      <Link href="/dashboard" className="btn-ghost btn-sm" title="Leave the room (you can come back with the same link)">
        <ArrowLeft className="h-4 w-4" />
      </Link>
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-white">{ready ? problem.title : 'Loading…'}</div>
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" /> {elapsed}
          </span>
          <span>{room.mode === 'match' ? 'Matched session' : 'Private room'}</span>
        </div>
      </div>
      <div className="ml-auto flex items-center gap-2">
        <span
          className={`hidden items-center gap-1 rounded-full px-2 py-0.5 text-[11px] sm:flex ${
            connStatus === 'connected' ? 'bg-emerald-400/10 text-emerald-300' : 'bg-amber-400/10 text-amber-300'
          }`}
          title={connStatus === 'connected' ? 'Live sync is on' : 'Reconnecting to live sync…'}
        >
          {connStatus === 'connected' ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
          {connStatus === 'connected' ? 'Live' : 'Reconnecting'}
        </span>
        <div className="flex -space-x-2">
          <Avatar id={selfId} name={`${selfName} (you)`} size={28} ring />
          {partner || partnerPeer ? (
            <span className="relative">
              <Avatar id={(partnerPeer?.userId ?? partner?.user_id)!} name={partnerName ?? 'Partner'} size={28} ring />
              <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-ink-950 ${partnerOnline ? 'bg-emerald-400' : 'bg-slate-500'}`} />
            </span>
          ) : null}
        </div>
        <span className="hidden max-w-[160px] truncate text-xs text-slate-400 md:inline">
          {partnerName ? (partnerOnline ? `with ${partnerName}` : `${partnerName} is away`) : 'Waiting for a partner'}
        </span>
        <button className="btn-secondary btn-sm" onClick={() => setInviteOpen(true)} title="Invite link">
          <Link2 className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Invite</span>
        </button>
        <button className="btn-danger btn-sm" onClick={endSession} title="End the session">
          <LogOut className="h-3.5 w-3.5" /> <span className="hidden sm:inline">End</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh min-h-0 flex-col md:h-[calc(100dvh-3.5rem)]">
      {header}
      {ended && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-amber-400/20 bg-amber-400/10 px-4 py-2 text-sm text-amber-200">
          <span>{ended} You can still look at the code.</span>
          <Link href="/dashboard" className="btn-secondary btn-sm">
            Go to dashboard
          </Link>
        </div>
      )}
      {desktop ? (
        <Split id="room-main" direction="horizontal" initial={wide ? 30 : 36} min={20} max={60} className="min-h-0 flex-1">
          {wide ? (
            statement
          ) : (
            <div className="flex h-full min-h-0 flex-col bg-ink-900">
              <div className="flex shrink-0 border-b border-ink-700">
                <button onClick={() => setSideTab('problem')} className={`flex flex-1 items-center justify-center gap-1.5 py-2 text-xs ${sideTab === 'problem' ? 'border-b-2 border-brand-400 text-white' : 'text-slate-400'}`}>
                  <FileText className="h-3.5 w-3.5" /> Problem
                </button>
                <button onClick={() => setSideTab('chat')} className={`flex flex-1 items-center justify-center gap-1.5 py-2 text-xs ${sideTab === 'chat' ? 'border-b-2 border-brand-400 text-white' : 'text-slate-400'}`}>
                  <VideoIcon className="h-3.5 w-3.5" /> Call & chat {unread > 0 && <span className="rounded-full bg-brand-500 px-1.5 text-[10px] text-white">{unread}</span>}
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <div className={sideTab === 'problem' ? 'h-full' : 'hidden'}>{statement}</div>
                <div className={sideTab === 'chat' ? 'flex h-full min-h-0 flex-col' : 'hidden'}>
                  <div className="shrink-0 border-b border-ink-700">{video}</div>
                  <div className="min-h-0 flex-1">{chat}</div>
                </div>
              </div>
            </div>
          )}
          {wide ? (
            <Split id="room-center" direction="horizontal" initial={72} min={45} max={82} className="h-full">
              <Split id="room-editor" direction="vertical" initial={64} min={25} max={85} className="h-full">
                {editor}
                {console_}
              </Split>
              {sidebar}
            </Split>
          ) : (
            <Split id="room-editor" direction="vertical" initial={64} min={25} max={85} className="h-full">
              {editor}
              {console_}
            </Split>
          )}
        </Split>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 border-b border-ink-700 bg-ink-900">
            {(['problem', 'code', 'result', 'chat'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setMobileTab(t)}
                className={`flex flex-1 items-center justify-center gap-1 py-2.5 text-sm capitalize ${mobileTab === t ? 'border-b-2 border-brand-400 text-white' : 'text-slate-400'}`}
              >
                {t === 'chat' ? 'Call & chat' : t}
                {t === 'chat' && unread > 0 && <span className="rounded-full bg-brand-500 px-1.5 text-[10px] text-white">{unread}</span>}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1">
            <div className={mobileTab === 'problem' ? 'h-full' : 'hidden'}>{statement}</div>
            <div className={mobileTab === 'code' ? 'h-full' : 'hidden'}>{editor}</div>
            <div className={mobileTab === 'result' ? 'h-full' : 'hidden'}>{console_}</div>
            <div className={mobileTab === 'chat' ? 'flex h-full min-h-0 flex-col' : 'hidden'}>
              <div className="shrink-0 border-b border-ink-700">{video}</div>
              <div className="min-h-0 flex-1">{chat}</div>
            </div>
          </div>
        </div>
      )}

      <ProblemPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={pick} current={slug ?? undefined} busy={picking} />

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite a partner">
        <p className="text-sm text-slate-400">Send this link to a friend. Up to two people can be in a room.</p>
        <div className="mt-3 flex gap-2">
          <input readOnly className="input font-mono text-xs" value={inviteUrl} onFocus={(e) => e.currentTarget.select()} />
          <button className="btn-primary shrink-0 px-3" onClick={copyInvite}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
        {copied && <div className="mt-2 text-xs text-emerald-300">Link copied</div>}
      </Modal>

      <div className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="animate-fade-up rounded-full border border-ink-600 bg-ink-800/95 px-4 py-2 text-sm text-slate-100 shadow-xl">
            {t.text}
          </div>
        ))}
      </div>
      {busy && !desktop && mobileTab !== 'result' && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-ink-800 px-3 py-2 text-xs text-slate-200 shadow-xl">
          <Spinner className="h-3.5 w-3.5" /> {runningLabel}
        </div>
      )}
    </div>
  );
}
