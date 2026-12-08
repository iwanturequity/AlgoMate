'use client';
// Client for /api/run. The server judges code against sample (run) or hidden (submit) tests.
import type { LangId } from './languages';
import { supabase } from './supabase';

export type Verdict = 'accepted' | 'wrong_answer' | 'runtime_error' | 'compile_error' | 'time_limit' | 'error';

export interface CaseOutcome {
  index: number;
  status: 'passed' | 'failed' | 'error' | 'not_run';
  input: unknown[];
  expected: unknown;
  output?: unknown;
  stdout?: string;
  error?: string;
}

export interface RunResult {
  verdict: Verdict;
  passed: number;
  total: number;
  cases: CaseOutcome[];
  compileError?: string;
  runtimeError?: string;
  message?: string;
  durationMs: number;
  mode: 'run' | 'submit';
  sampleCount: number;
}

export interface RunRequest {
  slug: string;
  language: LangId;
  code: string;
  mode: 'run' | 'submit';
  customTests?: unknown[][];
  roomId?: string;
}

export class RunError extends Error {
  constructor(message: string, public status = 0) {
    super(message);
  }
}

const RUN_TIMEOUT_MS = 75_000;

export async function runCode(req: RunRequest): Promise<RunResult> {
  const { data } = await supabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new RunError('Please sign in to run code.', 401);
  let res: Response;
  // The server gives up after 60s; never leave the Run button spinning longer than that
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), RUN_TIMEOUT_MS);
  try {
    res = await fetch('/api/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(req),
      signal: ctrl.signal,
    });
  } catch {
    clearTimeout(timer);
    if (ctrl.signal.aborted) throw new RunError('The code runner took too long to answer. Please try again.', 504);
    throw new RunError('Network problem. Check your connection and try again.');
  }
  clearTimeout(timer);
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // ignore
  }
  if (!res.ok) {
    const msg = (body as { error?: string } | null)?.error;
    if (res.status === 504) throw new RunError('The code runner took too long to answer. Please try again.', 504);
    throw new RunError(msg || `Run failed (${res.status}). Please try again.`, res.status);
  }
  return body as RunResult;
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  accepted: 'Accepted',
  wrong_answer: 'Wrong Answer',
  runtime_error: 'Runtime Error',
  compile_error: 'Compile Error',
  time_limit: 'Time Limit Exceeded',
  error: 'Runner Error',
};
