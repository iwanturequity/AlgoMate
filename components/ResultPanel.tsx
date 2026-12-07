'use client';
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Plus, Trash2, XCircle } from 'lucide-react';
import type { Problem } from '@/lib/problems';
import { VERDICT_LABEL, type CaseOutcome, type RunResult } from '@/lib/api';
import { formatValue } from '@/lib/format';
import { Spinner } from './ui';

export const MAX_CUSTOM = 5;

/** A custom test as raw text per parameter (JSON values). */
export type CustomCase = string[];

export function customFromExample(problem: Problem): CustomCase {
  const ex = problem.examples[0];
  return problem.signature.params.map((p) => (ex ? JSON.stringify(ex.input[p.name]) : ''));
}

/** Turn raw custom cases into argument arrays, or throw a readable error. */
export function parseCustom(problem: Problem, cases: CustomCase[]): unknown[][] {
  return cases.map((c, i) =>
    problem.signature.params.map((p, j) => {
      const raw = (c[j] ?? '').trim();
      if (!raw) throw new Error(`Custom case ${i + 1}: enter a value for \`${p.name}\`.`);
      try {
        return JSON.parse(raw);
      } catch {
        throw new Error(`Custom case ${i + 1}: \`${p.name}\` is not valid JSON (use [1,2,3], "text", true, null…).`);
      }
    }),
  );
}

const VERDICT_STYLE: Record<string, string> = {
  accepted: 'text-emerald-300',
  wrong_answer: 'text-rose-300',
  runtime_error: 'text-rose-300',
  compile_error: 'text-rose-300',
  time_limit: 'text-amber-300',
  error: 'text-amber-300',
};

interface Props {
  problem: Problem;
  result: RunResult | null;
  running: boolean;
  runningLabel?: string;
  error: string | null;
  resultNote?: string | null;
  custom: CustomCase[];
  setCustom: (c: CustomCase[]) => void;
  tab: 'cases' | 'result';
  setTab: (t: 'cases' | 'result') => void;
}

export function ResultPanel({ problem, result, running, runningLabel, error, resultNote, custom, setCustom, tab, setTab }: Props) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-ink-900">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-ink-700 px-2">
        {(['cases', 'result'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${tab === t ? 'bg-ink-700 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            {t === 'cases' ? 'Test cases' : 'Result'}
          </button>
        ))}
        {running && (
          <span className="ml-auto flex items-center gap-2 pr-2 text-xs text-slate-400">
            <Spinner className="h-3.5 w-3.5" /> {runningLabel ?? 'Running…'}
          </span>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {tab === 'cases' ? (
          <CasesTab problem={problem} custom={custom} setCustom={setCustom} />
        ) : (
          <ResultTab problem={problem} result={result} running={running} error={error} note={resultNote} />
        )}
      </div>
    </div>
  );
}

function CasesTab({ problem, custom, setCustom }: { problem: Problem; custom: CustomCase[]; setCustom: (c: CustomCase[]) => void }) {
  const total = problem.examples.length + custom.length;
  const [sel, setSel] = useState(0);
  const active = Math.min(sel, total - 1);
  const isCustom = active >= problem.examples.length;
  const ci = active - problem.examples.length;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        {problem.examples.map((_, i) => (
          <button key={i} onClick={() => setSel(i)} className={`rounded-md px-2.5 py-1 text-xs ${active === i ? 'bg-ink-700 text-white' : 'text-slate-400 hover:bg-ink-800'}`}>
            Case {i + 1}
          </button>
        ))}
        {custom.map((_, i) => (
          <button
            key={`c${i}`}
            onClick={() => setSel(problem.examples.length + i)}
            className={`rounded-md px-2.5 py-1 text-xs ${active === problem.examples.length + i ? 'bg-brand-500/20 text-brand-300' : 'text-slate-400 hover:bg-ink-800'}`}
          >
            Custom {i + 1}
          </button>
        ))}
        {custom.length < MAX_CUSTOM && (
          <button
            title="Add your own test case"
            onClick={() => {
              setCustom([...custom, customFromExample(problem)]);
              setSel(total);
            }}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-ink-800 hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        )}
      </div>
      <div className="mt-3 space-y-3">
        {problem.signature.params.map((p, j) => (
          <div key={p.name}>
            <div className="mb-1 font-mono text-xs text-slate-400">
              {p.name} <span className="text-slate-600">({p.type})</span>
            </div>
            {isCustom ? (
              <textarea
                spellCheck={false}
                rows={1}
                className="input min-h-[38px] resize-y font-mono text-[13px]"
                value={custom[ci]?.[j] ?? ''}
                onChange={(e) => {
                  const next = custom.map((c) => [...c]);
                  next[ci][j] = e.target.value;
                  setCustom(next);
                }}
              />
            ) : (
              <div className="break-all rounded-lg border border-ink-700 bg-ink-850 px-3 py-2 font-mono text-[13px] text-slate-200">
                {formatValue(problem.examples[active]?.input[p.name])}
              </div>
            )}
          </div>
        ))}
        {isCustom && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">The expected answer is computed by the reference solution.</span>
            <button
              className="btn-ghost btn-sm text-red-300"
              onClick={() => {
                setCustom(custom.filter((_, i) => i !== ci));
                setSel(Math.max(0, active - 1));
              }}
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ResultTab({ problem, result, running, error, note }: { problem: Problem; result: RunResult | null; running: boolean; error: string | null; note?: string | null }) {
  const [sel, setSel] = useState(0);
  if (running && !result) {
    return (
      <div className="flex items-center gap-2 py-6 text-sm text-slate-400">
        <Spinner /> Running your code…
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
      </div>
    );
  }
  if (!result) {
    return <div className="py-6 text-sm text-slate-500">Run your code to see results here. Shortcut: Ctrl + Enter (submit: Ctrl + Shift + Enter).</div>;
  }
  const accepted = result.verdict === 'accepted';
  const cases = result.cases;
  const active = cases[Math.min(sel, cases.length - 1)];
  return (
    <div className={running ? 'opacity-60' : ''}>
      {note && <div className="mb-2 text-xs text-slate-400">{note}</div>}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={`flex items-center gap-2 text-lg font-semibold ${VERDICT_STYLE[result.verdict]}`}>
          {accepted ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
          {VERDICT_LABEL[result.verdict]}
        </span>
        <span className="text-sm text-slate-400">
          {result.passed} / {result.total} tests passed
        </span>
        {result.durationMs > 0 && (
          <span className="flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" /> {result.durationMs} ms
          </span>
        )}
      </div>
      {result.mode === 'submit' && accepted && (
        <p className="mt-2 text-sm text-emerald-200/80">All hidden tests passed. Nice work! The problem is marked as solved.</p>
      )}
      {result.compileError && <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-rose-500/10 p-3 font-mono text-xs text-rose-200">{result.compileError}</pre>}
      {result.runtimeError && cases.length === 0 && <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-rose-500/10 p-3 font-mono text-xs text-rose-200">{result.runtimeError}</pre>}
      {result.message && <div className="mt-3 rounded-lg bg-amber-400/10 p-3 text-sm text-amber-200">{result.message}</div>}
      {cases.length > 0 && (
        <>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {cases.map((c, i) => (
              <button
                key={i}
                onClick={() => setSel(i)}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs ${c === active ? 'bg-ink-700 text-white' : 'text-slate-400 hover:bg-ink-800'}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${c.status === 'passed' ? 'bg-emerald-400' : c.status === 'not_run' ? 'bg-slate-500' : 'bg-rose-400'}`} />
                {caseLabel(result, c)}
              </button>
            ))}
          </div>
          {active && <CaseView problem={problem} c={active} />}
        </>
      )}
    </div>
  );
}

function caseLabel(result: RunResult, c: CaseOutcome): string {
  if (result.mode === 'submit') return `Test ${c.index + 1}`;
  return c.index < result.sampleCount ? `Case ${c.index + 1}` : `Custom ${c.index - result.sampleCount + 1}`;
}

function CaseView({ problem, c }: { problem: Problem; c: CaseOutcome }) {
  return (
    <div className="mt-3 space-y-2.5 text-[13px]">
      {problem.signature.params.map((p, j) => (
        <Field key={p.name} label={p.name} value={formatValue(c.input[j])} />
      ))}
      {c.status !== 'not_run' && c.output !== undefined && (
        <Field label="Your output" value={formatValue(c.output)} tone={c.status === 'passed' ? 'ok' : 'bad'} />
      )}
      <Field label="Expected" value={formatValue(c.expected)} />
      {c.error && <Field label="Error" value={c.error} tone="bad" pre />}
      {c.stdout && <Field label="Printed output" value={c.stdout} pre />}
    </div>
  );
}

function Field({ label, value, tone, pre }: { label: string; value: string; tone?: 'ok' | 'bad'; pre?: boolean }) {
  const color = tone === 'ok' ? 'text-emerald-200' : tone === 'bad' ? 'text-rose-200' : 'text-slate-200';
  return (
    <div>
      <div className="mb-1 text-xs text-slate-500">{label}</div>
      <div className={`max-h-48 overflow-auto break-all rounded-lg border border-ink-700 bg-ink-850 px-3 py-2 font-mono ${color} ${pre ? 'whitespace-pre-wrap' : ''}`}>
        {value || ' '}
      </div>
    </div>
  );
}
