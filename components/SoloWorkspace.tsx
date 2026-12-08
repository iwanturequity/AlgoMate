'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, List, Users } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { loadProblem, loadProblemIndex, type Problem, type ProblemSummary } from '@/lib/problems';
import { starterCode, type LangId } from '@/lib/languages';
import { runCode, type RunResult } from '@/lib/api';
import { errorText, supabase } from '@/lib/supabase';
import { getSavedLanguage, saveLanguage, useMediaQuery } from '@/lib/hooks';
import { preloadEditor } from '@/lib/editor-preload';
import { CodeEditor, type CodeEditorHandle } from './CodeEditor';
import { EditorToolbar } from './EditorToolbar';
import { ProblemStatement } from './ProblemStatement';
import { ResultPanel, parseCustom, type CustomCase } from './ResultPanel';
import { Split } from './Split';
import { GuestForm } from './AuthGate';
import { ErrorBox, Modal, PageLoader, Spinner } from './ui';

const codeKey = (slug: string, lang: LangId) => `algomate:code:${slug}:${lang}`;

export function SoloWorkspace({ slug }: { slug: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [index, setIndex] = useState<ProblemSummary[]>([]);
  const [lang, setLang] = useState<LangId | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState<'run' | 'submit' | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [tab, setTab] = useState<'cases' | 'result'>('cases');
  const [custom, setCustom] = useState<CustomCase[]>([]);
  const [solved, setSolved] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'problem' | 'code' | 'result'>('problem');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const editorRef = useRef<CodeEditorHandle>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingAfterAuth = useRef<null | (() => void)>(null);
  const userRef = useRef(user);
  userRef.current = user;

  // Start downloading the editor while the problem loads
  useEffect(() => preloadEditor({ now: true }), []);

  const load = useCallback(() => {
    setLoadError(null);
    loadProblem(slug)
      .then(setProblem)
      .catch((e) => setLoadError(errorText(e)));
  }, [slug]);

  useEffect(() => {
    setLang(getSavedLanguage());
    load();
    loadProblemIndex().then(setIndex).catch(() => {});
  }, [load]);

  useEffect(() => {
    setResult(null);
    setRunError(null);
    setCustom([]);
    setTab('cases');
  }, [slug]);

  useEffect(() => {
    if (!user) {
      setSolved(false);
      return;
    }
    let active = true;
    supabase()
      .from('submissions')
      .select('id')
      .eq('user_id', user.id)
      .eq('problem_slug', slug)
      .eq('verdict', 'accepted')
      .limit(1)
      .then(({ data }) => {
        if (active) setSolved(!!data?.length);
      });
    return () => {
      active = false;
    };
  }, [user, slug]);

  const pos = useMemo(() => index.findIndex((p) => p.slug === slug), [index, slug]);
  const prev = pos > 0 ? index[pos - 1] : null;
  const next = pos >= 0 && pos < index.length - 1 ? index[pos + 1] : null;

  const starter = problem && lang ? starterCode(lang, problem.signature) : '';
  const initialCode = useMemo(() => {
    if (!problem || !lang || typeof window === 'undefined') return '';
    return localStorage.getItem(codeKey(problem.slug, lang)) ?? starterCode(lang, problem.signature);
  }, [problem, lang]);

  const onCodeChange = (v: string) => {
    if (!problem || !lang) return;
    const key = codeKey(problem.slug, lang);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      try {
        if (v === starter) localStorage.removeItem(key);
        else localStorage.setItem(key, v);
      } catch {
        // storage full
      }
    }, 400);
  };

  const run = async (mode: 'run' | 'submit') => {
    if (!problem || !lang || running) return;
    if (!userRef.current) {
      pendingAfterAuth.current = () => void run(mode);
      setAuthOpen(true);
      return;
    }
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
    setRunning(mode);
    setRunError(null);
    setTab('result');
    setMobileTab('result');
    try {
      const r = await runCode({ slug: problem.slug, language: lang, code: editorRef.current?.getValue() ?? '', mode, customTests });
      setResult(r);
      if (mode === 'submit' && r.verdict === 'accepted') setSolved(true);
    } catch (e) {
      setResult(null);
      setRunError(errorText(e));
    } finally {
      setRunning(null);
    }
  };

  const practiceWithPartner = async () => {
    if (!problem) return;
    if (!userRef.current) {
      pendingAfterAuth.current = () => void practiceWithPartner();
      setAuthOpen(true);
      return;
    }
    setCreatingRoom(true);
    setRoomError(null);
    const { data, error } = await supabase().rpc('create_room', { p_problem_slug: problem.slug, p_language: lang ?? 'python' });
    if (error || !data) {
      setCreatingRoom(false);
      setRoomError(errorText(error, 'Could not create a room. Please try again.'));
      return;
    }
    router.push(`/room/${data}?invite=1`);
  };

  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 py-16">
        <ErrorBox onRetry={load}>{loadError}</ErrorBox>
        <Link href="/problems" className="mt-4 inline-block text-sm text-brand-300 hover:underline">
          ← Back to all problems
        </Link>
      </div>
    );
  }
  if (!problem || !lang) return <PageLoader label="Loading problem…" />;

  const statement = (
    <div className="h-full overflow-y-auto bg-ink-900">
      <ProblemStatement problem={problem} solved={solved} index={pos >= 0 ? pos : undefined} />
    </div>
  );
  const editor = (
    <div className="flex h-full min-h-0 flex-col">
      <EditorToolbar
        language={lang}
        onLanguage={(l) => {
          setLang(l);
          saveLanguage(l);
        }}
        onReset={() => {
          if (window.confirm('Replace your code with the starter code?')) editorRef.current?.replaceAll(starter);
        }}
        onRun={() => run('run')}
        onSubmit={() => run('submit')}
        running={running}
      />
      <div className="min-h-0 flex-1">
        <CodeEditor
          ref={editorRef}
          key={`${problem.slug}:${lang}`}
          language={lang}
          path={`solo/${problem.slug}/${lang}`}
          defaultValue={initialCode}
          onChange={onCodeChange}
          onRun={() => run('run')}
          onSubmit={() => run('submit')}
        />
      </div>
    </div>
  );
  const console_ = (
    <ResultPanel
      problem={problem}
      result={result}
      running={!!running}
      runningLabel={running === 'submit' ? 'Checking all tests…' : 'Running examples…'}
      error={runError}
      custom={custom}
      setCustom={setCustom}
      tab={tab}
      setTab={setTab}
    />
  );

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-1 border-b border-ink-700 bg-ink-950 px-2">
        <Link href="/problems" className="btn-ghost btn-sm" title="All problems">
          <List className="h-4 w-4" /> <span className="hidden sm:inline">Problems</span>
        </Link>
        <button className="btn-ghost btn-sm" disabled={!prev} onClick={() => prev && router.push(`/problems/${prev.slug}`)} title="Previous problem">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button className="btn-ghost btn-sm" disabled={!next} onClick={() => next && router.push(`/problems/${next.slug}`)} title="Next problem">
          <ChevronRight className="h-4 w-4" />
        </button>
        <div className="ml-auto flex items-center gap-2">
          {roomError && <span className="hidden text-xs text-red-300 sm:inline">{roomError}</span>}
          <button className="btn-primary btn-sm px-3" onClick={practiceWithPartner} disabled={creatingRoom}>
            {creatingRoom ? <Spinner className="h-3.5 w-3.5" /> : <Users className="h-3.5 w-3.5" />} Solve with a friend
          </button>
        </div>
      </div>

      {desktop ? (
        <Split id="solo-main" direction="horizontal" initial={42} min={25} max={70} className="min-h-0 flex-1">
          {statement}
          <Split id="solo-editor" direction="vertical" initial={64} min={25} max={85} className="h-full">
            {editor}
            {console_}
          </Split>
        </Split>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 border-b border-ink-700 bg-ink-900">
            {(['problem', 'code', 'result'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setMobileTab(t)}
                className={`flex-1 py-2.5 text-sm capitalize ${mobileTab === t ? 'border-b-2 border-brand-400 text-white' : 'text-slate-400'}`}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1">
            <div className={mobileTab === 'problem' ? 'h-full' : 'hidden'}>{statement}</div>
            <div className={mobileTab === 'code' ? 'h-full' : 'hidden'}>{editor}</div>
            <div className={mobileTab === 'result' ? 'h-full' : 'hidden'}>{console_}</div>
          </div>
        </div>
      )}

      <Modal open={authOpen} onClose={() => setAuthOpen(false)} title="Sign in to run code">
        <p className="mb-4 text-sm text-slate-400">Pick a name and continue as a guest. You can create a full account later.</p>
        <GuestForm
          onDone={() => {
            setAuthOpen(false);
            const fn = pendingAfterAuth.current;
            pendingAfterAuth.current = null;
            // let the auth state settle first
            setTimeout(() => fn?.(), 300);
          }}
        />
        <div className="mt-3 text-center text-sm text-slate-400">
          or{' '}
          <Link className="text-brand-300 hover:underline" href={`/login?next=/problems/${problem.slug}`}>
            sign in with email
          </Link>
        </div>
      </Modal>
    </div>
  );
}
