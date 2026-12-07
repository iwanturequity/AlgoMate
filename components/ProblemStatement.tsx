'use client';
import { useState } from 'react';
import { ChevronDown, CheckCircle2, Lightbulb } from 'lucide-react';
import type { Problem } from '@/lib/problems';
import { formatValue } from '@/lib/format';
import { Markdown } from './Markdown';
import { DifficultyBadge } from './ui';

export function formatInput(problem: Problem, input: Record<string, unknown>): string {
  return problem.signature.params.map((p) => `${p.name} = ${formatValue(input[p.name])}`).join(', ');
}

export function ProblemStatement({ problem, solved, index }: { problem: Problem; solved?: boolean; index?: number }) {
  const [openHint, setOpenHint] = useState<number | null>(null);
  return (
    <article className="px-5 py-5">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-xl font-semibold leading-tight text-white">
          {index !== undefined && <span className="text-slate-500">{index + 1}. </span>}
          {problem.title}
        </h1>
        {solved && (
          <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="h-4 w-4" /> Solved
          </span>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <DifficultyBadge difficulty={problem.difficulty} />
        {problem.topics.map((t) => (
          <span key={t} className="chip">
            {t}
          </span>
        ))}
      </div>

      <div className="mt-4">
        <Markdown text={problem.description} />
      </div>

      {problem.examples.map((ex, i) => (
        <div key={i} className="mt-5">
          <div className="mb-2 text-sm font-semibold text-slate-100">Example {i + 1}</div>
          <div className="rounded-lg border border-ink-700 bg-ink-850 px-4 py-3 font-mono text-[13px] leading-6">
            <div className="break-words">
              <span className="text-slate-500">Input: </span>
              <span className="text-slate-200">{formatInput(problem, ex.input)}</span>
            </div>
            <div className="break-words">
              <span className="text-slate-500">Output: </span>
              <span className="text-slate-200">{formatValue(ex.output)}</span>
            </div>
            {ex.explanation && (
              <div className="mt-1 whitespace-pre-wrap font-sans text-[13px] text-slate-400">
                <span className="text-slate-500">Explanation: </span>
                {ex.explanation}
              </div>
            )}
          </div>
        </div>
      ))}

      {problem.constraints.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 text-sm font-semibold text-slate-100">Constraints</div>
          <ul className="list-disc space-y-1 pl-6 font-mono text-[13px] text-slate-300">
            {problem.constraints.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      {problem.hints.length > 0 && (
        <div className="mt-6 space-y-2">
          {problem.hints.map((h, i) => (
            <div key={i} className="rounded-lg border border-ink-700">
              <button
                className="flex w-full items-center justify-between px-3 py-2 text-sm text-slate-300 hover:text-white"
                onClick={() => setOpenHint(openHint === i ? null : i)}
              >
                <span className="flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-amber-300" /> Hint {i + 1}
                </span>
                <ChevronDown className={`h-4 w-4 transition ${openHint === i ? 'rotate-180' : ''}`} />
              </button>
              {openHint === i && (
                <div className="border-t border-ink-700 px-3 py-2">
                  <Markdown text={h} className="prose-problem text-sm" />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="mt-8 text-xs text-slate-500">
        Write the function only: input parsing and output are handled for you. Run checks the examples; Submit checks all hidden tests.
      </p>
    </article>
  );
}
