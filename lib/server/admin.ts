// Server-only helpers for the admin portal: owner check, history log, dates in India time.
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { adminDb, jsonError, requireUser } from './supabase';

export type AdminAuth = { user: User; role: string; db: SupabaseClient } | { response: NextResponse };

/** Signed-in user who is listed in public.admin_users. Checked on every admin request. */
export async function requireAdmin(req: Request): Promise<AdminAuth> {
  const auth = await requireUser(req);
  if ('response' in auth) return auth;
  const db = adminDb();
  if (!db) return { response: jsonError(503, 'The server is not configured yet.') };
  if (auth.user.is_anonymous) return { response: jsonError(403, 'This account does not have admin access.') };
  const { data, error } = await db.from('admin_users').select('role').eq('user_id', auth.user.id).maybeSingle();
  if (error) {
    console.error('[admin] role check', error.message);
    return { response: jsonError(503, 'Could not check admin access. Please try again.') };
  }
  if (!data) return { response: jsonError(403, 'This account does not have admin access.') };
  return { user: auth.user, role: data.role as string, db };
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export interface EventInput {
  userId: string | null;
  kind: string;
  summary: string;
  detail?: Record<string, unknown>;
  actor?: User | null;
  externalId?: string | null;
}

/** Adds a row to the subscription history. Never throws (history must not break payments). */
export async function logBillingEvent(db: SupabaseClient, e: EventInput): Promise<void> {
  try {
    const row = {
      user_id: e.userId,
      kind: e.kind,
      summary: e.summary.slice(0, 500),
      detail: e.detail ?? {},
      external_id: e.externalId ?? null,
      actor_id: e.actor?.id ?? null,
      actor_email: e.actor?.email ?? null,
    };
    const q = e.externalId
      ? db.from('billing_events').upsert(row, { onConflict: 'external_id', ignoreDuplicates: true })
      : db.from('billing_events').insert(row);
    const { error } = await q;
    if (error) console.error('[billing_events]', e.kind, error.message);
  } catch (err) {
    console.error('[billing_events]', e.kind, err);
  }
}

// ---------------------------------------------------------------------------
// Dates (India time, UTC+5:30, no daylight saving)
// ---------------------------------------------------------------------------
export const IST_OFFSET_MS = 330 * 60 * 1000;

/** "7 Jan 2027" in India time */
export function istDate(ms: number | string | Date): string {
  const d = new Date(ms);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

/** End of the given YYYY-MM-DD day in India time. Null for a bad date. */
export function endOfIstDay(ymd: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const utc = Date.UTC(y, mo - 1, d, 23, 59, 59, 0) - IST_OFFSET_MS;
  const check = new Date(utc + IST_OFFSET_MS);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return new Date(utc);
}

/** Reads ?from=&to= (ISO). Defaults to the last 30 days. */
export function readRange(url: URL): { from: Date; to: Date } {
  const now = Date.now();
  const to = new Date(url.searchParams.get('to') || now);
  const from = new Date(url.searchParams.get('from') || now - 30 * 86400000);
  const safeTo = Number.isNaN(to.getTime()) ? new Date(now) : to;
  let safeFrom = Number.isNaN(from.getTime()) ? new Date(now - 30 * 86400000) : from;
  if (safeFrom >= safeTo) safeFrom = new Date(safeTo.getTime() - 86400000);
  // Keep queries bounded (about 5 years)
  if (safeTo.getTime() - safeFrom.getTime() > 5 * 366 * 86400000) safeFrom = new Date(safeTo.getTime() - 5 * 366 * 86400000);
  return { from: safeFrom, to: safeTo };
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function userLabels(db: SupabaseClient, ids: string[]): Promise<Record<string, { email: string | null; name: string | null }>> {
  const unique = Array.from(new Set(ids.filter((id) => UUID_RE.test(id))));
  if (!unique.length) return {};
  const { data, error } = await db.rpc('admin_user_labels', { p_ids: unique });
  if (error) {
    console.error('[admin] labels', error.message);
    return {};
  }
  return (data ?? {}) as Record<string, { email: string | null; name: string | null }>;
}
