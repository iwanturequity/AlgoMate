// Code execution providers.
// - PISTON_API_URL set  -> self-hosted Piston only (recommended for heavy use).
// - otherwise           -> free public services: paiza.io first (fast, 1-2 s, ~1 s run limit),
//                          Wandbox as fallback when paiza is down or busy.
import type { LangId } from '../languages';

export type Provider = 'piston' | 'paiza' | 'wandbox';

export interface ExecResult {
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number | null;
  signal: string | null;
  timedOut: boolean;
  durationMs: number;
  provider: Provider;
  infraError?: string;
  /** true when the service refused the job because it is overloaded (HTTP 429 etc.) */
  busy?: boolean;
}

/** Total time one execute() call may take, kept below the serverless function limit. */
const DEFAULT_BUDGET_MS = 50_000;
export const RUNNER_BUSY_MESSAGE = 'The code runner is busy right now. Please try again in a few seconds.';

export async function execute(lang: LangId, source: string, stdin: string, budgetMs = DEFAULT_BUDGET_MS): Promise<ExecResult> {
  const deadline = Date.now() + budgetMs;
  const piston = process.env.PISTON_API_URL?.trim();
  if (piston) return runPiston(piston, lang, source, stdin, deadline);

  // RUNNER_PROVIDER=paiza|wandbox pins one service (used by the smoke tests)
  const forced = process.env.RUNNER_PROVIDER?.trim();
  if (forced === 'paiza') return runPaiza(lang, source, stdin, deadline);
  if (forced === 'wandbox') return runWandbox(lang, source, stdin, deadline);

  const started = Date.now();
  let lastError: ExecResult | null = null;
  // paiza -> wandbox -> pause -> paiza -> wandbox ... until the budget runs out.
  // Only service failures move on to the next step; a program's own result (including a
  // time-out) is final.
  const plan: { provider: 'paiza' | 'wandbox'; waitMs: number }[] = [
    { provider: 'paiza', waitMs: 0 },
    { provider: 'wandbox', waitMs: 0 },
    { provider: 'paiza', waitMs: 2500 },
    { provider: 'wandbox', waitMs: 4000 },
    { provider: 'paiza', waitMs: 4000 },
  ];
  for (const step of plan) {
    if (step.waitMs) {
      if (deadline - Date.now() < step.waitMs + 6000) break;
      await sleep(step.waitMs);
    }
    if (deadline - Date.now() < 5000) break;
    const r = step.provider === 'paiza' ? await runPaiza(lang, source, stdin, deadline) : await runWandbox(lang, source, stdin, deadline);
    if (!r.infraError) return { ...r, durationMs: Date.now() - started };
    lastError = r;
  }
  return {
    ...(lastError ?? emptyResult('wandbox')),
    infraError: lastError?.busy || !lastError ? RUNNER_BUSY_MESSAGE : lastError.infraError,
    durationMs: Date.now() - started,
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function emptyResult(provider: Provider): ExecResult {
  return { stdout: '', stderr: '', compileOutput: '', exitCode: null, signal: null, timedOut: false, durationMs: 0, provider };
}

async function fetchWithTimeout(url: string, init: RequestInit, ms: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.max(1000, ms));
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, cache: 'no-store' });
  } finally {
    clearTimeout(timer);
  }
}

function infra(provider: Provider, message: string, started: number, busy = false): ExecResult {
  return { ...emptyResult(provider), durationMs: Date.now() - started, infraError: message, busy };
}

function networkError(provider: Provider, e: unknown, started: number): ExecResult {
  const aborted = e instanceof Error && e.name === 'AbortError';
  return infra(provider, aborted ? 'Code runner timed out' : 'Code runner is unreachable', started, true);
}

const isBusyStatus = (status: number) => status === 429 || status === 502 || status === 503 || status === 504;

// ---------------------------------------------------------------------------
// Piston (self-hosted)
// ---------------------------------------------------------------------------
const PISTON_LANG: Record<LangId, { language: string; file: string }> = {
  python: { language: 'python', file: 'main.py' },
  javascript: { language: 'javascript', file: 'main.js' },
  typescript: { language: 'typescript', file: 'main.ts' },
  cpp: { language: 'c++', file: 'main.cpp' },
  java: { language: 'java', file: 'Main.java' },
};

async function runPiston(url: string, lang: LangId, source: string, stdin: string, deadline: number): Promise<ExecResult> {
  const started = Date.now();
  const cfg = PISTON_LANG[lang];
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: cfg.language,
          version: '*',
          files: [{ name: cfg.file, content: source }],
          stdin,
          compile_timeout: 15000,
          run_timeout: 10000,
        }),
      },
      deadline - Date.now(),
    );
    const text = await res.text();
    if (!res.ok) {
      return isBusyStatus(res.status)
        ? infra('piston', RUNNER_BUSY_MESSAGE, started, true)
        : infra('piston', `Code runner error ${res.status}: ${text.slice(0, 200)}`, started);
    }
    const j = JSON.parse(text);
    const compileErr = j.compile && j.compile.code !== 0 ? `${j.compile.stderr || ''}${j.compile.stdout || ''}` : '';
    const signal = j.run?.signal ?? null;
    return {
      stdout: j.run?.stdout ?? '',
      stderr: j.run?.stderr ?? '',
      compileOutput: compileErr,
      exitCode: typeof j.run?.code === 'number' ? j.run.code : null,
      signal,
      timedOut: signal === 'SIGKILL',
      durationMs: Date.now() - started,
      provider: 'piston',
    };
  } catch (e) {
    return networkError('piston', e, started);
  }
}

// ---------------------------------------------------------------------------
// paiza.io (free public API, "guest" key)
// ---------------------------------------------------------------------------
const PAIZA = 'https://api.paiza.io/runners';
const PAIZA_LANG: Record<LangId, string> = {
  python: 'python3',
  javascript: 'javascript',
  typescript: 'typescript',
  cpp: 'cpp',
  java: 'java',
};

interface PaizaDetails {
  status?: string;
  build_stdout?: string | null;
  build_stderr?: string | null;
  build_result?: string | null;
  stdout?: string | null;
  stderr?: string | null;
  exit_code?: string | number | null;
  result?: string | null;
  error?: string;
}

async function runPaiza(lang: LangId, source: string, stdin: string, deadline: number): Promise<ExecResult> {
  const started = Date.now();
  const code = source;
  try {
    const res = await fetchWithTimeout(
      `${PAIZA}/create`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source_code: code, language: PAIZA_LANG[lang], input: stdin, api_key: 'guest' }),
      },
      Math.min(15_000, deadline - Date.now()),
    );
    if (!res.ok) return infra('paiza', `Code runner error ${res.status}`, started, isBusyStatus(res.status) || res.status >= 500);
    const created = (await res.json()) as { id?: string; error?: string };
    if (!created.id) return infra('paiza', `Code runner error: ${String(created.error ?? 'no job id').slice(0, 200)}`, started, true);

    let wait = 400;
    for (;;) {
      await sleep(wait);
      wait = Math.min(1000, wait + 200);
      if (Date.now() > deadline - 1000) return infra('paiza', 'Code runner timed out', started, true);
      const st = await fetchWithTimeout(`${PAIZA}/get_status?id=${encodeURIComponent(created.id)}&api_key=guest`, {}, 8000);
      if (!st.ok) return infra('paiza', `Code runner error ${st.status}`, started, true);
      const sj = (await st.json()) as { status?: string; error?: string };
      if (sj.error) return infra('paiza', `Code runner error: ${String(sj.error).slice(0, 200)}`, started, true);
      if (sj.status === 'completed') break;
    }
    const dres = await fetchWithTimeout(`${PAIZA}/get_details?id=${encodeURIComponent(created.id)}&api_key=guest`, {}, 8000);
    if (!dres.ok) return infra('paiza', `Code runner error ${dres.status}`, started, true);
    const d = (await dres.json()) as PaizaDetails;
    if (d.error) return infra('paiza', `Code runner error: ${String(d.error).slice(0, 200)}`, started, true);

    if (d.build_result && d.build_result !== 'success') {
      const out = `${d.build_stderr ?? ''}${d.build_stdout ?? ''}`.trim();
      if (d.build_result === 'timeout') return infra('paiza', 'Compilation timed out', started, true);
      return { ...emptyResult('paiza'), compileOutput: out || 'Compilation failed', durationMs: Date.now() - started };
    }
    const exit = d.exit_code === null || d.exit_code === undefined || d.exit_code === '' ? null : Number(d.exit_code);
    return {
      stdout: d.stdout ?? '',
      stderr: d.stderr ?? '',
      compileOutput: '',
      exitCode: Number.isFinite(exit) ? exit : null,
      signal: null,
      timedOut: d.result === 'timeout',
      durationMs: Date.now() - started,
      provider: 'paiza',
    };
  } catch (e) {
    return networkError('paiza', e, started);
  }
}

// ---------------------------------------------------------------------------
// Wandbox (free public service, about 10 runs per minute per server address)
// ---------------------------------------------------------------------------
const WANDBOX = 'https://wandbox.org/api';
const FALLBACK_COMPILERS: Record<LangId, string> = {
  python: 'cpython-3.12.16',
  javascript: 'nodejs-20.17.0',
  typescript: 'typescript-5.6.2',
  cpp: 'gcc-13.2.0',
  java: 'openjdk-jdk-21+35',
};
const COMPILER_PATTERNS: Record<LangId, RegExp> = {
  python: /^cpython-3\.(\d+)\.(\d+)$/,
  javascript: /^nodejs-(\d+)\.(\d+)\.(\d+)$/,
  typescript: /^typescript-(\d+)\.(\d+)\.(\d+)$/,
  cpp: /^gcc-(\d+)\.(\d+)\.(\d+)$/,
  java: /^openjdk-jdk-(\d+)\+(\d+)$/,
};
// Very new releases on Wandbox can be pre-release builds; cap at known-good majors.
const MAX_MAJOR: Partial<Record<LangId, number>> = { python: 13, java: 21, cpp: 13 };

let compilerCache: { at: number; map: Record<LangId, string> } | null = null;
let wandboxCoolDownUntil = 0;

async function compilers(): Promise<Record<LangId, string>> {
  if (compilerCache && Date.now() - compilerCache.at < 6 * 3600_000) return compilerCache.map;
  const map = { ...FALLBACK_COMPILERS };
  try {
    const res = await fetchWithTimeout(`${WANDBOX}/list.json`, {}, 8_000);
    if (res.ok) {
      const list = (await res.json()) as { name: string }[];
      for (const lang of Object.keys(COMPILER_PATTERNS) as LangId[]) {
        const pat = COMPILER_PATTERNS[lang];
        const best = list
          .map((c) => ({ name: c.name, m: c.name.match(pat) }))
          .filter((c) => c.m)
          .map((c) => ({ name: c.name, v: c.m!.slice(1).map(Number) }))
          .filter((c) => (MAX_MAJOR[lang] ? c.v[0] <= MAX_MAJOR[lang]! : true))
          .sort((a, b) => {
            for (let i = 0; i < Math.max(a.v.length, b.v.length); i++) {
              const d = (b.v[i] ?? 0) - (a.v[i] ?? 0);
              if (d) return d;
            }
            return 0;
          })[0];
        if (best) map[lang] = best.name;
      }
    }
  } catch {
    // keep fallbacks
  }
  compilerCache = { at: Date.now(), map };
  return map;
}

async function runWandbox(lang: LangId, source: string, stdin: string, deadline: number): Promise<ExecResult> {
  const started = Date.now();
  if (Date.now() < wandboxCoolDownUntil) return infra('wandbox', RUNNER_BUSY_MESSAGE, started, true);
  const names = await compilers();
  const body: Record<string, unknown> = { compiler: names[lang], code: source, stdin, save: false };
  if (lang === 'cpp') body['compiler-option-raw'] = '-O2\n-std=gnu++17';
  try {
    const res = await fetchWithTimeout(
      `${WANDBOX}/compile.json`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
      deadline - Date.now(),
    );
    const text = await res.text();
    if (!res.ok) {
      if (res.status === 429) {
        // Wandbox blocks an address for up to a minute after ~10 quick runs
        wandboxCoolDownUntil = Date.now() + 20_000;
        return infra('wandbox', RUNNER_BUSY_MESSAGE, started, true);
      }
      if (/unknown compiler/i.test(text)) compilerCache = null;
      return infra('wandbox', `Code runner error ${res.status}: ${text.slice(0, 200)}`, started, isBusyStatus(res.status) || res.status >= 500);
    }
    const j = JSON.parse(text);
    const status = j.status === undefined || j.status === '' ? null : Number(j.status);
    const signal = j.signal ? String(j.signal) : null;
    const compileError = String(j.compiler_error ?? '');
    const stdout = String(j.program_output ?? '');
    const stderr = String(j.program_error ?? '');
    // Wandbox reports compile failures through compiler_error with no program output
    const compileFailed = compileError.length > 0 && !stdout && (status ?? 1) !== 0;
    return {
      stdout,
      stderr,
      compileOutput: compileFailed ? compileError : '',
      exitCode: status,
      signal,
      // Wandbox kills runaway programs after ~30 s: exit 137 (SIGKILL) or 152 (SIGXCPU), empty signal
      timedOut: (!!signal && /kill|xcpu|alarm/i.test(signal)) || status === 137 || status === 152,
      durationMs: Date.now() - started,
      provider: 'wandbox',
    };
  } catch (e) {
    return networkError('wandbox', e, started);
  }
}
