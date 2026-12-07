'use client';
import { Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Difficulty } from '@/lib/problems';
import { DIFFICULTY_LABEL } from '@/lib/problems';
import { colorFor, initials } from '@/lib/format';

export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-3 py-24 text-slate-400">
      <Spinner className="h-5 w-5" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

const DIFF_STYLE: Record<Difficulty, string> = {
  easy: 'text-emerald-300 bg-emerald-400/10 border-emerald-400/25',
  medium: 'text-amber-300 bg-amber-400/10 border-amber-400/25',
  hard: 'text-rose-300 bg-rose-400/10 border-rose-400/25',
};

export function DifficultyBadge({ difficulty, className = '' }: { difficulty: Difficulty; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${DIFF_STYLE[difficulty]} ${className}`}>
      {DIFFICULTY_LABEL[difficulty]}
    </span>
  );
}

export function Avatar({ id, name, size = 32, ring }: { id: string; name: string; size?: number; ring?: boolean }) {
  return (
    <span
      title={name}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-ink-950 ${ring ? 'ring-2 ring-ink-900' : ''}`}
      style={{ width: size, height: size, background: colorFor(id), fontSize: Math.max(10, size * 0.38) }}
    >
      {initials(name)}
    </span>
  );
}

export function ErrorBox({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-200">
      <div>{children}</div>
      {onRetry && (
        <button className="btn-secondary btn-sm shrink-0" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 px-4 py-[8vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`card w-full animate-fade-up p-5 shadow-2xl ${wide ? 'max-w-2xl' : 'max-w-sm'}`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <button className="btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      {icon && <div className="mb-1 text-slate-500">{icon}</div>}
      <div className="font-medium text-slate-200">{title}</div>
      {children && <div className="max-w-sm text-sm text-slate-400">{children}</div>}
    </div>
  );
}
