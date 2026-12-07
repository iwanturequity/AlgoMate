'use client';
// Building blocks for the admin portal: stat cards, range picker, charts, badges.
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { RANGE_OPTIONS, type RangeKey } from '@/lib/admin';

/** Animates a number from its previous value to the new one. */
export function CountUp({ value, format = (n) => Math.round(n).toLocaleString('en-IN') }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const prev = useRef(0);
  useEffect(() => {
    const from = prev.current;
    const to = value;
    prev.current = value;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setShown(to);
      return;
    }
    const start = performance.now();
    const dur = 800;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(from + (to - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{format(shown)}</>;
}

/** Card that tilts slightly toward the pointer. */
export function TiltCard({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const rx = useSpring(useTransform(y, [0, 1], [5, -5]), { stiffness: 200, damping: 20 });
  const ry = useSpring(useTransform(x, [0, 1], [-6, 6]), { stiffness: 200, damping: 20 });
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left) / r.width);
        y.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => {
        x.set(0.5);
        y.set(0.5);
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const TONES = {
  brand: 'from-brand-500/20 to-transparent text-brand-300',
  green: 'from-emerald-500/20 to-transparent text-emerald-300',
  amber: 'from-amber-400/20 to-transparent text-amber-300',
  rose: 'from-rose-500/20 to-transparent text-rose-300',
  sky: 'from-sky-500/20 to-transparent text-sky-300',
  violet: 'from-fuchsia-500/20 to-transparent text-fuchsia-300',
} as const;
export type Tone = keyof typeof TONES;

export function StatCard({
  label,
  value,
  format,
  hint,
  icon,
  tone = 'brand',
  delay = 0,
  loading,
}: {
  label: string;
  value: number | null | undefined;
  format?: (n: number) => string;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
  delay?: number;
  loading?: boolean;
}) {
  return (
    <TiltCard delay={delay} className="card group relative overflow-hidden p-4">
      <div className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${TONES[tone]} opacity-70 blur-2xl transition group-hover:opacity-100`} />
      <div className="relative flex items-start justify-between gap-2">
        <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
        {icon && <div className={`rounded-lg bg-ink-800/80 p-1.5 ${TONES[tone].split(' ').pop()}`}>{icon}</div>}
      </div>
      <div className="relative mt-2 text-2xl font-semibold tracking-tight text-white">
        {loading || value === null || value === undefined ? (
          <span className="inline-block h-7 w-24 animate-pulse rounded bg-ink-700/70" />
        ) : (
          <CountUp value={value} format={format} />
        )}
      </div>
      {hint && <div className="relative mt-1 text-xs text-slate-500">{hint}</div>}
    </TiltCard>
  );
}

export function RangePicker({
  value,
  onChange,
  custom,
  onCustom,
}: {
  value: RangeKey;
  onChange: (k: RangeKey) => void;
  custom: { from: string; to: string };
  onCustom: (c: { from: string; to: string }) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1 rounded-xl border border-ink-700 bg-ink-900/80 p-1" role="tablist" aria-label="Date range">
        {RANGE_OPTIONS.map((o) => (
          <button
            key={o.key}
            role="tab"
            aria-selected={value === o.key}
            onClick={() => onChange(o.key)}
            className={`relative rounded-lg px-3 py-1.5 text-xs font-medium transition ${value === o.key ? 'text-white' : 'text-slate-400 hover:text-white'}`}
          >
            {value === o.key && (
              <motion.span layoutId="admin-range" className="absolute inset-0 rounded-lg bg-brand-500/90 shadow-glow" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
            )}
            <span className="relative">{o.label}</span>
          </button>
        ))}
      </div>
      {value === 'custom' && (
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <input type="date" className="input w-auto py-1.5 text-xs" value={custom.from} max={custom.to} onChange={(e) => onCustom({ ...custom, from: e.target.value })} aria-label="From date" />
          <span>to</span>
          <input type="date" className="input w-auto py-1.5 text-xs" value={custom.to} min={custom.from} onChange={(e) => onCustom({ ...custom, to: e.target.value })} aria-label="To date" />
        </div>
      )}
    </div>
  );
}

export interface ChartSeries {
  key: string;
  label: string;
  className: string; // tailwind bg classes
}

/** Grouped bar chart with hover details. Values can be negative-free numbers only. */
export function BarChart({
  rows,
  series,
  format = (n) => n.toLocaleString('en-IN'),
  height = 200,
  empty = 'Nothing in this period yet.',
}: {
  rows: ({ label: string } & Record<string, number | string>)[];
  series: ChartSeries[];
  format?: (n: number) => string;
  height?: number;
  empty?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...rows.flatMap((r) => series.map((s) => Number(r[s.key]) || 0)));
  const total = rows.reduce((a, r) => a + series.reduce((b, s) => b + (Number(r[s.key]) || 0), 0), 0);
  const labelEvery = Math.max(1, Math.ceil(rows.length / 8));
  const h = hover !== null ? rows[hover] : null;

  return (
    <div className="relative">
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-slate-400">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-sm ${s.className}`} /> {s.label}
          </span>
        ))}
        <span className="ml-auto min-h-[1rem] text-slate-300">
          {h ? (
            <>
              <span className="text-slate-500">{h.label}: </span>
              {series.map((s, i) => (
                <span key={s.key}>
                  {i > 0 && ' · '}
                  {s.label} {format(Number(h[s.key]) || 0)}
                </span>
              ))}
            </>
          ) : null}
        </span>
      </div>
      <div className="relative" style={{ height }}>
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="border-t border-dashed border-ink-700/70" />
          ))}
        </div>
        {total === 0 && <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">{empty}</div>}
        <div className="relative flex h-full items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
          {rows.map((r, i) => (
            <div
              key={r.label + i}
              className={`flex h-full min-w-0 flex-1 items-end justify-center gap-[2px] rounded-t transition ${hover === i ? 'bg-white/[0.04]' : ''}`}
              onMouseEnter={() => setHover(i)}
            >
              {series.map((s, si) => {
                const v = Number(r[s.key]) || 0;
                return (
                  <motion.div
                    key={s.key}
                    className={`w-full max-w-[22px] rounded-t-[4px] ${s.className}`}
                    initial={{ height: 0 }}
                    animate={{ height: `${(v / max) * 100}%` }}
                    transition={{ duration: 0.6, delay: Math.min(0.5, i * 0.015) + si * 0.05, ease: [0.22, 1, 0.36, 1] }}
                    style={{ minHeight: v > 0 ? 3 : 0 }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="relative mt-2 h-4 text-[10px] text-slate-500">
        {rows.map((r, i) =>
          i % labelEvery === 0 ? (
            <span key={r.label + i} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${((i + 0.5) / rows.length) * 100}%` }}>
              {r.label}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}

export function Funnel({ steps, footnote }: { steps: { label: string; value: number; hint?: string }[]; footnote?: string }) {
  const top = Math.max(1, steps[0]?.value ?? 1);
  return (
    <div className="space-y-3">
      {steps.map((s, i) => {
        const pct = Math.round((s.value / top) * 100);
        const prev = i > 0 ? steps[i - 1].value : null;
        const conv = prev && s.value <= prev ? Math.round((s.value / prev) * 100) : null;
        return (
          <div key={s.label}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="text-slate-300">{s.label}</span>
              <span className="font-semibold text-white">
                {s.value.toLocaleString('en-IN')}
                {conv !== null && <span className="ml-2 text-xs font-normal text-slate-500">{conv}% of previous</span>}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-ink-800">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-brand-500 via-fuchsia-500 to-amber-400"
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(pct, s.value > 0 ? 2 : 0)}%` }}
                transition={{ duration: 0.8, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            {s.hint && <div className="mt-1 text-[11px] text-slate-500">{s.hint}</div>}
          </div>
        );
      })}
      {footnote && <p className="text-[11px] text-slate-500">{footnote}</p>}
    </div>
  );
}

const BADGE = {
  green: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200',
  amber: 'border-amber-300/30 bg-amber-300/10 text-amber-200',
  rose: 'border-rose-400/30 bg-rose-400/10 text-rose-200',
  brand: 'border-brand-400/30 bg-brand-400/10 text-brand-200',
  slate: 'border-ink-600 bg-ink-800 text-slate-300',
  violet: 'border-fuchsia-400/30 bg-fuchsia-400/10 text-fuchsia-200',
} as const;

export function Badge({ tone = 'slate', children, className = '' }: { tone?: keyof typeof BADGE; children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium ${BADGE[tone]} ${className}`}>{children}</span>;
}

export function Section({ title, subtitle, action, children, className = '', delay = 0 }: { title: string; subtitle?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className={`card p-5 ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-48">
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-2xl font-semibold tracking-tight text-white">
          {title}
        </motion.h1>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Notice({ tone = 'amber', children }: { tone?: 'amber' | 'rose' | 'brand'; children: ReactNode }) {
  const cls =
    tone === 'rose'
      ? 'border-rose-400/30 bg-rose-400/10 text-rose-200'
      : tone === 'brand'
        ? 'border-brand-400/30 bg-brand-400/10 text-brand-200'
        : 'border-amber-300/30 bg-amber-300/10 text-amber-100';
  return <div className={`rounded-xl border px-3 py-2.5 text-sm ${cls}`}>{children}</div>;
}
