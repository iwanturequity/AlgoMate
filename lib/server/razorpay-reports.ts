// Server-only: read payments, refunds, payouts and invoices from Razorpay and turn them into dashboard numbers.
// Amounts stay in paise (1 rupee = 100 paise).
import { IST_OFFSET_MS } from './admin';
import { rzpGet, type RzpSubscription } from './razorpay';

export interface RzpPayment {
  id: string;
  amount: number;
  currency: string;
  status: string; // created | authorized | captured | refunded | failed
  captured: boolean;
  fee: number | null;
  tax: number | null;
  amount_refunded: number;
  method: string | null;
  email: string | null;
  invoice_id: string | null;
  description: string | null;
  error_reason: string | null;
  error_description: string | null;
  created_at: number;
}
export interface RzpRefund {
  id: string;
  payment_id: string;
  amount: number;
  status: string;
  created_at: number;
}
export interface RzpSettlement {
  id: string;
  amount: number;
  status: string; // created | processed | failed
  fees: number;
  tax: number;
  utr: string | null;
  created_at: number;
}
export interface RzpInvoice {
  id: string;
  subscription_id: string | null;
  payment_id: string | null;
  status: string;
  amount: number;
  amount_paid: number;
  paid_at: number | null;
  created_at: number;
}
export interface RzpDispute {
  id: string;
  payment_id: string;
  amount: number;
  amount_deducted: number;
  status: string;
  created_at: number;
}
export interface RzpSubscriptionFull extends RzpSubscription {
  paid_count?: number;
  created_at: number;
}

export interface Snapshot {
  at: number;
  mode: 'live' | 'test' | 'unknown';
  payments: RzpPayment[];
  refunds: RzpRefund[];
  settlements: RzpSettlement[];
  invoices: RzpInvoice[];
  disputes: RzpDispute[];
  subscriptions: RzpSubscriptionFull[];
  warnings: string[];
}

export function reportsConfigured(): boolean {
  return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function razorpayMode(): Snapshot['mode'] {
  const id = process.env.RAZORPAY_KEY_ID || '';
  return id.startsWith('rzp_live_') ? 'live' : id.startsWith('rzp_test_') ? 'test' : 'unknown';
}

const PAGE = 100;
const MAX_PAGES = 30; // up to 3,000 records per list

async function listAll<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const res = await rzpGet<{ items?: T[] }>(`${path}${sep}count=${PAGE}&skip=${page * PAGE}`);
    const items = res.items ?? [];
    out.push(...items);
    if (items.length < PAGE) break;
  }
  return out;
}

let cache: Snapshot | null = null;
let inflight: Promise<Snapshot> | null = null;
const TTL = 60_000;

/** Everything the reports need, cached for a minute per server instance. */
export async function razorpaySnapshot(force = false): Promise<Snapshot> {
  if (!force && cache && Date.now() - cache.at < TTL) return cache;
  if (inflight) return inflight;
  inflight = (async () => {
    const warnings: string[] = [];
    const get = async <T,>(label: string, path: string): Promise<T[]> => {
      try {
        return await listAll<T>(path);
      } catch (e) {
        warnings.push(`${label}: ${(e as Error).message}`);
        return [];
      }
    };
    const [payments, refunds, settlements, invoices, disputes, subscriptions] = await Promise.all([
      get<RzpPayment>('Payments', '/payments'),
      get<RzpRefund>('Refunds', '/refunds'),
      get<RzpSettlement>('Bank payouts', '/settlements'),
      get<RzpInvoice>('Invoices', '/invoices'),
      get<RzpDispute>('Chargebacks', '/disputes'),
      get<RzpSubscriptionFull>('Subscriptions', '/subscriptions'),
    ]);
    const snap: Snapshot = { at: Date.now(), mode: razorpayMode(), payments, refunds, settlements, invoices, disputes, subscriptions, warnings };
    if (warnings.length < 6) cache = snap; // do not cache a total outage
    return snap;
  })();
  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

export function isCaptured(p: RzpPayment): boolean {
  return p.captured || p.status === 'captured' || p.status === 'refunded';
}

/** subscription id -> AlgoMate user id (from the notes we attach when creating it). */
export function subscriptionOwners(snap: Snapshot): Map<string, string> {
  const m = new Map<string, string>();
  for (const s of snap.subscriptions) {
    const notes = s.notes;
    if (notes && !Array.isArray(notes) && notes.user_id) m.set(s.id, notes.user_id);
  }
  return m;
}

/** payment id -> subscription id */
export function paymentSubscriptions(snap: Snapshot): Map<string, string> {
  const byInvoice = new Map(snap.invoices.map((i) => [i.id, i]));
  const m = new Map<string, string>();
  for (const p of snap.payments) {
    const inv = p.invoice_id ? byInvoice.get(p.invoice_id) : undefined;
    if (inv?.subscription_id) m.set(p.id, inv.subscription_id);
  }
  for (const inv of snap.invoices) if (inv.payment_id && inv.subscription_id) m.set(inv.payment_id, inv.subscription_id);
  return m;
}

export interface EarningsBucket {
  key: string;
  label: string;
  collected: number;
  refunds: number;
  fees: number;
  net: number;
  payments: number;
}

export interface EarningsReport {
  mode: Snapshot['mode'];
  fetchedAt: number;
  bucket: 'day' | 'month';
  totals: {
    collected: number;
    refunds: number;
    fees: number;
    tax: number;
    chargebacks: number;
    net: number;
    payments: number;
    failed: number;
  };
  allTime: { collected: number; net: number };
  payouts: {
    settled: number;
    settledAllTime: number;
    pendingEstimate: number;
    last: { amount: number; at: number; status: string } | null;
    count: number;
  };
  subscriptions: { new: number; renewals: number };
  series: EarningsBucket[];
  warnings: string[];
}

function istKey(ms: number, bucket: 'day' | 'month'): string {
  const d = new Date(ms + IST_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return bucket === 'day' ? `${y}-${m}-${String(d.getUTCDate()).padStart(2, '0')}` : `${y}-${m}`;
}

function bucketLabel(key: string, bucket: 'day' | 'month'): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d || 1));
  return bucket === 'day'
    ? date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    : date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
}

export function buildEarnings(snap: Snapshot, from: Date, to: Date): EarningsReport {
  const f = from.getTime();
  const t = to.getTime();
  const inRange = (sec: number | null | undefined) => !!sec && sec * 1000 >= f && sec * 1000 < t;

  const captured = snap.payments.filter(isCaptured);
  const capturedIn = captured.filter((p) => inRange(p.created_at));
  const refundsOk = snap.refunds.filter((r) => r.status !== 'failed');
  const refundsIn = refundsOk.filter((r) => inRange(r.created_at));
  const disputesLost = snap.disputes.filter((d) => (d.amount_deducted || 0) > 0);
  const disputesIn = disputesLost.filter((d) => inRange(d.created_at));

  const sum = <T,>(xs: T[], fn: (x: T) => number) => xs.reduce((a, x) => a + (fn(x) || 0), 0);

  const collected = sum(capturedIn, (p) => p.amount);
  const fees = sum(capturedIn, (p) => p.fee ?? 0);
  const tax = sum(capturedIn, (p) => p.tax ?? 0);
  const refunds = sum(refundsIn, (r) => r.amount);
  const chargebacks = sum(disputesIn, (d) => d.amount_deducted);

  const collectedAll = sum(captured, (p) => p.amount);
  const netAll = collectedAll - sum(captured, (p) => p.fee ?? 0) - sum(refundsOk, (r) => r.amount) - sum(disputesLost, (d) => d.amount_deducted);

  const processed = snap.settlements.filter((s) => s.status === 'processed');
  const settledAll = sum(processed, (s) => s.amount);
  const lastSettlement = [...snap.settlements].sort((a, b) => b.created_at - a.created_at)[0];

  // New subscriptions vs renewals: the first paid invoice of a subscription is "new"
  const paidInvoices = snap.invoices.filter((i) => i.status === 'paid' && i.subscription_id && i.paid_at);
  const bySub = new Map<string, RzpInvoice[]>();
  for (const inv of paidInvoices) {
    const list = bySub.get(inv.subscription_id!) ?? [];
    list.push(inv);
    bySub.set(inv.subscription_id!, list);
  }
  let newSubs = 0;
  let renewals = 0;
  bySub.forEach((list) => {
    list.sort((a, b) => (a.paid_at ?? 0) - (b.paid_at ?? 0));
    list.forEach((inv, i) => {
      if (!inRange(inv.paid_at)) return;
      if (i === 0) newSubs++;
      else renewals++;
    });
  });

  // Chart buckets
  const bucket: 'day' | 'month' = t - f > 120 * 86400000 ? 'month' : 'day';
  const series = new Map<string, EarningsBucket>();
  const step = bucket === 'day' ? 86400000 : 28 * 86400000;
  for (let ms = f; ms < t; ms += step) {
    const key = istKey(ms, bucket);
    if (!series.has(key)) series.set(key, { key, label: bucketLabel(key, bucket), collected: 0, refunds: 0, fees: 0, net: 0, payments: 0 });
  }
  const lastKey = istKey(t - 1, bucket);
  if (!series.has(lastKey)) series.set(lastKey, { key: lastKey, label: bucketLabel(lastKey, bucket), collected: 0, refunds: 0, fees: 0, net: 0, payments: 0 });
  const add = (sec: number, fn: (b: EarningsBucket) => void) => {
    const b = series.get(istKey(sec * 1000, bucket));
    if (b) fn(b);
  };
  for (const p of capturedIn)
    add(p.created_at, (b) => {
      b.collected += p.amount;
      b.fees += p.fee ?? 0;
      b.payments += 1;
    });
  for (const r of refundsIn) add(r.created_at, (b) => (b.refunds += r.amount));
  for (const d of disputesIn) add(d.created_at, (b) => (b.refunds += d.amount_deducted));
  const ordered = Array.from(series.values()).sort((a, b) => a.key.localeCompare(b.key));
  for (const b of ordered) b.net = b.collected - b.fees - b.refunds;

  return {
    mode: snap.mode,
    fetchedAt: snap.at,
    bucket,
    totals: {
      collected,
      refunds,
      fees,
      tax,
      chargebacks,
      net: collected - fees - refunds - chargebacks,
      payments: capturedIn.length,
      failed: snap.payments.filter((p) => p.status === 'failed' && inRange(p.created_at)).length,
    },
    allTime: { collected: collectedAll, net: netAll },
    payouts: {
      settled: sum(processed.filter((s) => inRange(s.created_at)), (s) => s.amount),
      settledAllTime: settledAll,
      pendingEstimate: Math.max(0, netAll - settledAll),
      last: lastSettlement ? { amount: lastSettlement.amount, at: lastSettlement.created_at, status: lastSettlement.status } : null,
      count: processed.length,
    },
    subscriptions: { new: newSubs, renewals },
    series: ordered,
    warnings: snap.warnings,
  };
}

export const dashboardLinks = {
  payment: (id: string) => `https://dashboard.razorpay.com/app/payments/${encodeURIComponent(id)}`,
  subscription: (id: string) => `https://dashboard.razorpay.com/app/subscriptions/${encodeURIComponent(id)}`,
  settlement: (id: string) => `https://dashboard.razorpay.com/app/settlements/${encodeURIComponent(id)}`,
};
