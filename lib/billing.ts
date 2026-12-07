'use client';
// Plan limits and Razorpay checkout (browser side). The server decides access; this only shows it.
import { useCallback, useEffect, useState } from 'react';
import { errorText, supabase } from './supabase';

export const FREE_MATCHES = 7;
export const PRO_PRICE_INR = Number(process.env.NEXT_PUBLIC_PRO_PRICE_INR || 99);

export interface MatchAccess {
  guest: boolean;
  subscribed: boolean;
  used: number;
  limit: number;
  remaining: number;
  status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  /** Has a paid Razorpay subscription with time left */
  paid?: boolean;
  /** Has complimentary Pro from an admin */
  comp?: boolean;
  comp_lifetime?: boolean;
  comp_expires_at?: string | null;
}

export class BillingError extends Error {
  constructor(message: string, public status = 0) {
    super(message);
  }
}

async function token(): Promise<string> {
  const { data } = await supabase().auth.getSession();
  const t = data.session?.access_token;
  if (!t) throw new BillingError('Please sign in first.', 401);
  return t;
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new BillingError('Network problem. Check your connection and try again.');
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new BillingError(data.error || `Request failed (${res.status}).`, res.status);
  return data;
}

export async function getMatchAccess(): Promise<MatchAccess> {
  const { data, error } = await supabase().rpc('get_match_access');
  if (error || !data) throw new BillingError(errorText(error, 'Could not load your plan.'));
  return data as MatchAccess;
}

/** Ask the server to re-read the subscription from Razorpay (renewals, cancellations). */
export async function syncSubscription(): Promise<boolean> {
  try {
    const r = await post<{ changed?: boolean }>('/api/billing/sync');
    return !!r.changed;
  } catch {
    return false;
  }
}

export function cancelSubscription(): Promise<{ ok: boolean }> {
  return post('/api/billing/cancel');
}

/** A subscription that has a status but no current access may just have renewed. */
function mayNeedSync(a: MatchAccess): boolean {
  return !a.subscribed && !!a.status && ['active', 'authenticated', 'pending', 'halted'].includes(a.status);
}

export function useMatchAccess(enabled = true) {
  const [access, setAccess] = useState<MatchAccess | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (sync = false) => {
    setError(null);
    try {
      if (sync) await syncSubscription();
      let a = await getMatchAccess();
      if (!sync && mayNeedSync(a) && (await syncSubscription())) a = await getMatchAccess();
      setAccess(a);
      return a;
    } catch (e) {
      setError(errorText(e, 'Could not load your plan.'));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);

  return { access, loading, error, reload };
}

// ---------------------------------------------------------------------------
// Razorpay Checkout
// ---------------------------------------------------------------------------
interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
}
interface RazorpayInstance {
  open(): void;
  on(event: 'payment.failed', cb: (r: { error?: { description?: string } }) => void): void;
}
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let scriptPromise: Promise<void> | null = null;
function loadCheckoutScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      s.remove();
      reject(new BillingError('Could not load the payment window. Check your connection or turn off ad blockers and try again.'));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export type CheckoutResult = 'paid' | 'dismissed';

/** Opens Razorpay Checkout for the Pro plan. Resolves 'paid' once the server has confirmed the payment. */
export async function startCheckout(opts: { name?: string; email?: string | null }): Promise<CheckoutResult> {
  const [{ subscriptionId, keyId, email }] = await Promise.all([
    post<{ subscriptionId: string; keyId: string; email: string | null }>('/api/billing/subscribe'),
    loadCheckoutScript(),
  ]);
  if (!window.Razorpay) throw new BillingError('The payment window did not load. Please refresh and try again.');

  return new Promise<CheckoutResult>((resolve, reject) => {
    let settled = false;
    const rzp = new window.Razorpay!({
      key: keyId,
      subscription_id: subscriptionId,
      name: process.env.NEXT_PUBLIC_APP_NAME || 'AlgoMate',
      description: `Pro – unlimited matchmaking (₹${PRO_PRICE_INR}/month)`,
      prefill: { name: opts.name || undefined, email: opts.email || email || undefined },
      theme: { color: '#6366f1' },
      handler: async (resp: RazorpayResponse) => {
        settled = true;
        try {
          await post('/api/billing/verify', resp);
          resolve('paid');
        } catch (e) {
          reject(e);
        }
      },
      modal: {
        ondismiss: () => {
          if (!settled) resolve('dismissed');
        },
      },
    });
    rzp.on('payment.failed', () => {
      // Razorpay shows the reason and lets the user retry inside the window
    });
    rzp.open();
  });
}
