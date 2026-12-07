// Parses harness output and compares results with expected answers.
import type { ExecResult } from './exec';

export type Verdict = 'accepted' | 'wrong_answer' | 'runtime_error' | 'compile_error' | 'time_limit' | 'error';
export type CompareMode = 'exact' | 'unordered' | 'unordered-deep' | 'float' | 'check';

export interface CaseOutcome {
  index: number;
  status: 'passed' | 'failed' | 'error' | 'not_run';
  input: unknown[];
  expected: unknown;
  output?: unknown;
  stdout?: string;
  error?: string;
}

export interface JudgeResult {
  verdict: Verdict;
  passed: number;
  total: number;
  cases: CaseOutcome[];
  compileError?: string;
  runtimeError?: string;
  message?: string;
  durationMs: number;
}

interface Segment {
  index: number;
  logs: string;
  result?: string;
  error?: string;
}

const MAX_LOG = 2000;

export function parseSegments(stdout: string): Map<number, Segment> {
  const out = new Map<number, Segment>();
  const markers = Array.from(stdout.matchAll(/(?:^|\n)@@CASE (\d+)@@\n/g));
  markers.forEach((m, k) => {
    const start = (m.index ?? 0) + m[0].length;
    const end = k + 1 < markers.length ? markers[k + 1].index ?? stdout.length : stdout.length;
    const seg = stdout.slice(start, end);
    const index = Number(m[1]);
    const r = seg.lastIndexOf('@@RESULT@@');
    const e = seg.lastIndexOf('@@ERROR@@');
    const trimLog = (s: string) => {
      const t = s.replace(/\n$/, '');
      return t.length > MAX_LOG ? t.slice(0, MAX_LOG) + '\n…(output truncated)' : t;
    };
    if (r >= 0 && r > e) {
      out.set(index, { index, logs: trimLog(seg.slice(0, r)), result: seg.slice(r + 10).split('\n')[0] });
    } else if (e >= 0) {
      out.set(index, { index, logs: trimLog(seg.slice(0, e)), error: seg.slice(e + 9).split('\n')[0] });
    } else {
      out.set(index, { index, logs: trimLog(seg) });
    }
  });
  return out;
}

function canon(v: unknown): string {
  return JSON.stringify(v) ?? 'null';
}

function deepSort(v: unknown): unknown {
  if (!Array.isArray(v)) return v;
  return v.map(deepSort).sort((a, b) => (canon(a) < canon(b) ? -1 : canon(a) > canon(b) ? 1 : 0));
}

function equalWithTolerance(a: unknown, b: unknown, tol: number): boolean {
  if (typeof a === 'number' && typeof b === 'number') {
    if (a === b) return true;
    return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((x, i) => equalWithTolerance(x, b[i], tol));
  }
  return canon(a) === canon(b);
}

export function sameValue(
  got: unknown,
  expected: unknown,
  mode: CompareMode,
  resultType: string,
  args: unknown[],
  check?: (args: unknown[], got: unknown, expected: unknown) => boolean,
): boolean {
  // An empty list/tree may come back as null from some languages
  if ((resultType === 'ListNode' || resultType === 'TreeNode') && got === null) got = [];
  if (resultType === 'double' || resultType === 'double[]') mode = mode === 'check' ? mode : 'float';
  switch (mode) {
    case 'check':
      try {
        return !!check?.(args, got, expected);
      } catch {
        return false;
      }
    case 'float':
      return equalWithTolerance(got, expected, 1e-5);
    case 'unordered':
      if (!Array.isArray(got) || !Array.isArray(expected)) return false;
      return canon([...got].sort((a, b) => (canon(a) < canon(b) ? -1 : 1))) === canon([...expected].sort((a, b) => (canon(a) < canon(b) ? -1 : 1)));
    case 'unordered-deep':
      return canon(deepSort(got)) === canon(deepSort(expected));
    default:
      return canon(got) === canon(expected);
  }
}

export function judge(opts: {
  exec: ExecResult;
  tests: unknown[][];
  expected: unknown[];
  mode: CompareMode;
  resultType: string;
  check?: (args: unknown[], got: unknown, expected: unknown) => boolean;
  stopAtFirstFailure: boolean;
}): JudgeResult {
  const { exec, tests, expected } = opts;
  const total = tests.length;
  const base = { total, durationMs: exec.durationMs };
  if (exec.infraError) {
    return { ...base, verdict: 'error', passed: 0, cases: [], message: exec.infraError };
  }
  if (exec.compileOutput) {
    return { ...base, verdict: 'compile_error', passed: 0, cases: [], compileError: exec.compileOutput.slice(0, 6000) };
  }
  const segs = parseSegments(exec.stdout);
  const cases: CaseOutcome[] = [];
  let passed = 0;
  let verdict: Verdict = 'accepted';
  let runtimeError: string | undefined;

  for (let i = 0; i < total; i++) {
    const seg = segs.get(i);
    const outcome: CaseOutcome = { index: i, status: 'not_run', input: tests[i], expected: expected[i] };
    if (!seg || (seg.result === undefined && seg.error === undefined)) {
      outcome.stdout = seg?.logs;
      if (verdict === 'accepted') {
        verdict = exec.timedOut ? 'time_limit' : 'runtime_error';
        runtimeError = exec.timedOut
          ? 'Time limit exceeded: all tests together must finish in about 1 second. Look for an infinite loop or a faster algorithm.'
          : (exec.stderr || `Program stopped unexpectedly${exec.signal ? ` (${exec.signal})` : ''}`).slice(0, 4000);
        outcome.error = runtimeError;
        outcome.status = 'error';
      }
      cases.push(outcome);
      if (opts.stopAtFirstFailure) break;
      continue;
    }
    outcome.stdout = seg.logs || undefined;
    if (seg.error !== undefined) {
      outcome.status = 'error';
      outcome.error = seg.error;
      if (verdict === 'accepted') {
        verdict = 'runtime_error';
        runtimeError = seg.error;
      }
      cases.push(outcome);
      if (opts.stopAtFirstFailure) break;
      continue;
    }
    let got: unknown;
    try {
      got = JSON.parse(seg.result!);
    } catch {
      got = seg.result;
    }
    outcome.output = got;
    if (sameValue(got, expected[i], opts.mode, opts.resultType, tests[i], opts.check)) {
      outcome.status = 'passed';
      passed++;
      cases.push(outcome);
    } else {
      outcome.status = 'failed';
      if (verdict === 'accepted') verdict = 'wrong_answer';
      cases.push(outcome);
      if (opts.stopAtFirstFailure) break;
    }
  }
  return { ...base, verdict, passed, cases, runtimeError };
}
