// GET /api/admin/activity?q=&limit= – payments, refunds and admin actions, newest first.
import { ok, requireAdmin, userLabels } from '@/lib/server/admin';
import {
  dashboardLinks,
  isCaptured,
  paymentSubscriptions,
  razorpaySnapshot,
  reportsConfigured,
  subscriptionOwners,
} from '@/lib/server/razorpay-reports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface Item {
  id: string;
  at: number;
  type: 'payment' | 'payment_failed' | 'refund' | 'admin' | 'subscription';
  title: string;
  amount?: number;
  email?: string | null;
  userId?: string | null;
  actor?: string | null;
  link?: string;
}

const SKIP_EVENT_KINDS = new Set(['subscription.charged', 'subscription.activated', 'subscription.authenticated', 'checkout.verified']);

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if ('response' in auth) return auth.response;
  const { db } = auth;
  const url = new URL(req.url);
  const q = (url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 120);
  const limit = Math.max(1, Math.min(200, Number(url.searchParams.get('limit')) || 30));

  const items: Item[] = [];
  const warnings: string[] = [];

  const { data: events } = await db
    .from('billing_events')
    .select('id, user_id, kind, summary, detail, actor_email, created_at')
    .order('created_at', { ascending: false })
    .limit(400);

  const userIds: string[] = (events ?? []).map((e) => e.user_id as string).filter(Boolean);

  if (reportsConfigured()) {
    const snap = await razorpaySnapshot();
    warnings.push(...snap.warnings);
    const owners = subscriptionOwners(snap);
    const paySub = paymentSubscriptions(snap);
    const payUser = (pid: string) => owners.get(paySub.get(pid) ?? '') ?? null;
    const payEmail = new Map(snap.payments.map((p) => [p.id, p.email]));
    for (const p of snap.payments) {
      const uid = payUser(p.id);
      if (uid) userIds.push(uid);
      const paid = isCaptured(p);
      if (!paid && p.status !== 'failed') continue;
      items.push({
        id: p.id,
        at: p.created_at * 1000,
        type: paid ? 'payment' : 'payment_failed',
        title: paid ? 'Payment received' : `Payment failed${p.error_reason ? ` (${p.error_reason.replace(/_/g, ' ')})` : ''}`,
        amount: p.amount,
        email: p.email,
        userId: uid,
        link: dashboardLinks.payment(p.id),
      });
    }
    for (const r of snap.refunds) {
      const uid = payUser(r.payment_id);
      items.push({
        id: r.id,
        at: r.created_at * 1000,
        type: 'refund',
        title: `Refund ${r.status}`,
        amount: -r.amount,
        email: payEmail.get(r.payment_id) ?? null,
        userId: uid,
        link: dashboardLinks.payment(r.payment_id),
      });
    }
  }

  for (const e of events ?? []) {
    if (SKIP_EVENT_KINDS.has(e.kind as string)) continue;
    const detail = (e.detail ?? {}) as Record<string, unknown>;
    items.push({
      id: `ev-${e.id}`,
      at: new Date(e.created_at as string).getTime(),
      type: (e.kind as string).startsWith('subscription.') ? 'subscription' : 'admin',
      title: e.summary as string,
      email: typeof detail.email === 'string' ? detail.email : null,
      userId: (e.user_id as string) ?? null,
      actor: e.actor_email as string | null,
    });
  }

  const labels = await userLabels(db, userIds);
  for (const it of items) if (it.userId && labels[it.userId]?.email) it.email = labels[it.userId].email;

  const filtered = q
    ? items.filter((i) => `${i.title} ${i.email ?? ''} ${i.actor ?? ''} ${i.id}`.toLowerCase().includes(q))
    : items;
  filtered.sort((a, b) => b.at - a.at);
  return ok({ items: filtered.slice(0, limit), total: filtered.length, warnings });
}
