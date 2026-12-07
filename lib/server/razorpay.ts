// Server-only Razorpay Subscriptions client and helpers.
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

const API = 'https://api.razorpay.com/v1';

export const PRO_PRICE_INR = Number(process.env.NEXT_PUBLIC_PRO_PRICE_INR || 99);

export interface RzpSubscription {
  id: string;
  plan_id: string;
  status: string; // created | authenticated | active | pending | halted | cancelled | completed | expired
  current_start: number | null;
  current_end: number | null;
  ended_at: number | null;
  charge_at: number | null;
  notes?: Record<string, string> | [];
  has_scheduled_changes?: boolean;
}

export class RazorpayError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export function razorpayConfigured(): boolean {
  return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_PLAN_ID);
}

async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  let res: Response;
  try {
    res = await fetch(API + path, {
      method: init?.method ?? 'GET',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: init?.body ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new RazorpayError('Could not reach the payment service. Please try again.', 503);
  }
  const body = (await res.json().catch(() => ({}))) as { error?: { description?: string } };
  if (!res.ok) throw new RazorpayError(body.error?.description || `Payment service error (${res.status})`, res.status);
  return body as T;
}

/** Read-only GET against the Razorpay API (used by the admin reports). */
export function rzpGet<T>(path: string): Promise<T> {
  return call<T>(path);
}

export function createSubscription(userId: string): Promise<RzpSubscription> {
  return call<RzpSubscription>('/subscriptions', {
    method: 'POST',
    body: {
      plan_id: process.env.RAZORPAY_PLAN_ID,
      total_count: 60, // up to 5 years of monthly renewals; the user can cancel any time
      quantity: 1,
      customer_notify: 1,
      notes: { user_id: userId, app: 'algomate' },
    },
  });
}

export function fetchSubscription(id: string): Promise<RzpSubscription> {
  return call<RzpSubscription>(`/subscriptions/${encodeURIComponent(id)}`);
}

export function cancelSubscription(id: string, atCycleEnd: boolean): Promise<RzpSubscription> {
  return call<RzpSubscription>(`/subscriptions/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: { cancel_at_cycle_end: atCycleEnd ? 1 : 0 },
  });
}

function safeEqualHex(a: string, b: string): boolean {
  const x = Buffer.from(a, 'utf8');
  const y = Buffer.from(b, 'utf8');
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Checkout success signature: HMAC-SHA256(payment_id + "|" + subscription_id, key_secret). */
export function verifyCheckoutSignature(paymentId: string, subscriptionId: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET || '';
  if (!secret || !paymentId || !subscriptionId || !signature) return false;
  const expected = createHmac('sha256', secret).update(`${paymentId}|${subscriptionId}`).digest('hex');
  return safeEqualHex(expected, signature);
}

/** Webhook signature: HMAC-SHA256(raw body, webhook_secret). */
export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  if (!secret || !signature) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}

export function noteUserId(sub: RzpSubscription): string | null {
  const notes = sub.notes;
  if (!notes || Array.isArray(notes)) return null;
  return notes.user_id || null;
}

/**
 * Store Razorpay's view of a subscription. Paid access lasts until current_period_end.
 * When a payment was just verified but Razorpay has not filled current_end yet, give one month.
 */
export async function saveSubscription(
  db: SupabaseClient,
  userId: string,
  sub: RzpSubscription,
  opts: { paymentVerified?: boolean; cancelAtPeriodEnd?: boolean } = {},
): Promise<void> {
  const { data: existing } = await db.from('subscriptions').select('current_period_end, cancel_at_period_end').eq('user_id', userId).maybeSingle();
  let periodEnd: string | null = sub.current_end ? new Date(sub.current_end * 1000).toISOString() : (existing?.current_period_end as string | null) ?? null;
  if (opts.paymentVerified && ['active', 'authenticated'].includes(sub.status)) {
    const provisional = Date.now() + 31 * 24 * 3600 * 1000;
    if (!periodEnd || new Date(periodEnd).getTime() < Date.now()) periodEnd = new Date(provisional).toISOString();
  }
  // A subscription that has ended (e.g. cancelled right away by an admin) gives no access after it ended
  if (periodEnd && ['cancelled', 'completed', 'expired'].includes(sub.status)) {
    const caps = [sub.ended_at ? sub.ended_at * 1000 : null];
    if (!sub.ended_at && existing?.current_period_end) caps.push(new Date(existing.current_period_end as string).getTime());
    const cap = Math.min(...caps.filter((c): c is number => typeof c === 'number' && !Number.isNaN(c)));
    if (Number.isFinite(cap) && cap < new Date(periodEnd).getTime()) periodEnd = new Date(cap).toISOString();
  }
  const row = {
    user_id: userId,
    provider: 'razorpay',
    provider_subscription_id: sub.id,
    plan: 'pro_monthly',
    status: sub.status,
    current_period_end: periodEnd,
    cancel_at_period_end:
      opts.cancelAtPeriodEnd ?? (sub.status === 'cancelled' || sub.status === 'completed' ? true : (existing?.cancel_at_period_end as boolean) ?? false),
    updated_at: new Date().toISOString(),
  };
  const { error } = await db.from('subscriptions').upsert(row, { onConflict: 'user_id' });
  if (error) throw new Error(`Could not save subscription: ${error.message}`);
}
