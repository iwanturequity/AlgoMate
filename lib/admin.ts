'use client';
// Browser helpers for the admin portal. The server checks admin access on every call.
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';

export class AdminError extends Error {
  constructor(message: string, public status = 0) {
    super(message);
  }
}

export async function adminFetch<T>(path: string, init?: { method?: 'GET' | 'POST'; body?: unknown }): Promise<T> {
  const { data } = await supabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new AdminError('Please sign in first.', 401);
  let res: Response;
  try {
    res = await fetch(path, {
      method: init?.method ?? 'GET',
      headers: { Authorization: `Bearer ${token}`, ...(init?.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new AdminError('Network problem. Check your connection and try again.');
  }
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new AdminError(body.error || `Request failed (${res.status}).`, res.status);
  return body;
}

/** Loads an admin endpoint and reloads when the path changes. */
export function useAdminData<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const seq = useRef(0);

  const load = useCallback(
    async (override?: string) => {
      const p = override ?? path;
      if (!p) return;
      const id = ++seq.current;
      setLoading(true);
      setError(null);
      try {
        const d = await adminFetch<T>(p);
        if (id === seq.current) setData(d);
      } catch (e) {
        if (id === seq.current) setError((e as Error).message);
      } finally {
        if (id === seq.current) setLoading(false);
      }
    },
    [path],
  );

  useEffect(() => {
    void load();
  }, [load]);

  return { data, error, loading, reload: load, setData };
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------
/** Paise -> "₹1,234" (or "₹1,234.50") */
export function inr(paise: number | null | undefined, opts: { compact?: boolean } = {}): string {
  const rupees = (paise ?? 0) / 100;
  if (opts.compact && Math.abs(rupees) >= 100000) {
    return '₹' + new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(rupees);
  }
  return (
    (rupees < 0 ? '−₹' : '₹') +
    Math.abs(rupees).toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2, maximumFractionDigits: 2 })
  );
}

export function num(n: number | null | undefined): string {
  return (n ?? 0).toLocaleString('en-IN');
}

export function dateIST(v: string | number | Date | null | undefined, withTime = false): string {
  if (v === null || v === undefined || v === '') return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
    timeZone: 'Asia/Kolkata',
  });
}

export function relative(v: string | number | null | undefined): string {
  if (!v) return 'never';
  const t = new Date(v).getTime();
  const diff = t - Date.now();
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (abs < 60000) return 'just now';
  if (abs < 3600000) return rtf.format(Math.round(diff / 60000), 'minute');
  if (abs < 86400000) return rtf.format(Math.round(diff / 3600000), 'hour');
  if (abs < 30 * 86400000) return rtf.format(Math.round(diff / 86400000), 'day');
  return dateIST(v);
}

export function waitText(sec: number | null | undefined): string {
  if (sec === null || sec === undefined) return '—';
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m}m ${s}s` : `${m}m`;
}

// ---------------------------------------------------------------------------
// Date ranges (India time)
// ---------------------------------------------------------------------------
export type RangeKey = 'today' | '7d' | '30d' | 'month' | 'all' | 'custom';

export const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7 days' },
  { key: '30d', label: '30 days' },
  { key: 'month', label: 'This month' },
  { key: 'all', label: 'All time' },
  { key: 'custom', label: 'Custom' },
];

const IST = 330 * 60000;
/** Start of the India-time day containing ms */
function istDayStart(ms: number): number {
  const d = new Date(ms + IST);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - IST;
}

export function ymdIST(ms: number): string {
  const d = new Date(ms + IST);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function ymdToIstStart(ymd: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - IST;
}

/** All-time start: before AlgoMate took any payment or sign-up. */
const ALL_TIME_START = Date.UTC(2025, 0, 1) - IST;

export function rangeFor(key: RangeKey, custom?: { from: string; to: string }): { from: number; to: number } {
  const now = Date.now();
  const today = istDayStart(now);
  const tomorrow = today + 86400000;
  switch (key) {
    case 'today':
      return { from: today, to: tomorrow };
    case '7d':
      return { from: today - 6 * 86400000, to: tomorrow };
    case '30d':
      return { from: today - 29 * 86400000, to: tomorrow };
    case 'month': {
      const d = new Date(now + IST);
      return { from: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - IST, to: tomorrow };
    }
    case 'all':
      return { from: ALL_TIME_START, to: tomorrow };
    case 'custom': {
      const f = custom ? ymdToIstStart(custom.from) : null;
      const t = custom ? ymdToIstStart(custom.to) : null;
      if (f === null || t === null || t < f) return { from: today - 29 * 86400000, to: tomorrow };
      return { from: f, to: t + 86400000 };
    }
  }
}

export function rangeQuery(r: { from: number; to: number }): string {
  return `from=${encodeURIComponent(new Date(r.from).toISOString())}&to=${encodeURIComponent(new Date(r.to).toISOString())}`;
}
