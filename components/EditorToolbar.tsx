'use client';
import { Play, RotateCcw, Send } from 'lucide-react';
import { LANGUAGES, type LangId } from '@/lib/languages';
import { Spinner } from './ui';

interface Props {
  language: LangId;
  onLanguage: (l: LangId) => void;
  onReset: () => void;
  onRun: () => void;
  onSubmit: () => void;
  running: 'run' | 'submit' | null;
  disabled?: boolean;
  children?: React.ReactNode;
}

export function EditorToolbar({ language, onLanguage, onReset, onRun, onSubmit, running, disabled, children }: Props) {
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 border-b border-ink-700 bg-ink-900 px-2">
      <select
        aria-label="Language"
        className="h-8 rounded-md border border-ink-600 bg-ink-850 px-2 text-sm text-slate-200 focus:border-brand-400 focus:outline-none"
        value={language}
        onChange={(e) => onLanguage(e.target.value as LangId)}
      >
        {LANGUAGES.map((l) => (
          <option key={l.id} value={l.id}>
            {l.label}
          </option>
        ))}
      </select>
      <button className="btn-ghost btn-sm" title="Reset to the starter code" onClick={onReset}>
        <RotateCcw className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Reset</span>
      </button>
      {children}
      <div className="ml-auto flex items-center gap-2">
        <button className="btn-secondary btn-sm px-3" onClick={onRun} disabled={!!running || disabled} title="Run the examples (Ctrl+Enter)">
          {running === 'run' ? <Spinner className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />} Run
        </button>
        <button className="btn-success btn-sm px-3" onClick={onSubmit} disabled={!!running || disabled} title="Check all hidden tests (Ctrl+Shift+Enter)">
          {running === 'submit' ? <Spinner className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />} Submit
        </button>
      </div>
    </div>
  );
}
