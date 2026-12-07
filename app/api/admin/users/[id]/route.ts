// GET /api/admin/users/:id – one account: plan, access source, usage and subscription history.
import { jsonError } from '@/lib/server/supabase';
import { ok, requireAdmin, UUID_RE } from '@/lib/server/admin';
import { dashboardLinks, isCaptured, razorpaySnapshot, reportsConfigured, subscriptionOwners } from '@/lib/server/razorpay-reports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface HistoryItem {
  at: string;
  kind: string;
  title: string;
  amount?: number;
  actor?: string | null;
  link?: string;
  tone: 'good' | 'bad' | 'info' | 'admin';
}

interface EventRow {
  id: number;
  kind: string;
  summary: string;
  detail: Record<string, unknown>;
  actor_email: string | null;
  created_at: string;
}

const PAYMENT_EVENT_KINDS = new Set(['subscription.charged', 'checkout.verified']);

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin(req);
  if ('response' in auth) return auth.response;
  if (!UUID_RE.test(params.id)) return jsonError(400, 'Invalid user id.');

  const { data, error } = await auth.db.rpc('admin_user_detail', { p_user: params.id });
  if (error) {
    console.error('[admin/user]', error.message);
    return jsonError(500, 'Could not load this user.');
  }
  if (!data) return jsonError(404, 'User not found.');
  const detail = data as {
    subscription: { provider_subscription_id: string | null } | null;
    events: EventRow[];
  };

  const history: HistoryItem[] = [];
  const warnings: string[] = [];
  let razorpayOk = false;

  if (reportsConfigured()) {
    try {
      const snap = await razorpaySnapshot();
      razorpayOk = snap.warnings.length === 0;
      warnings.push(...snap.warnings);
      const owners = subscriptionOwners(snap);
      const subIds = new Set<string>();
      owners.forEach((uid, sid) => uid === params.id && subIds.add(sid));
      if (detail.subscription?.provider_subscription_id) subIds.add(detail.subscription.provider_subscription_id);
      for (const e of detail.events) if (typeof e.detail?.subscription_id === 'string') subIds.add(e.detail.subscription_id);

      const invoices = snap.invoices.filter((i) => i.subscription_id && subIds.has(i.subscription_id));
      const invoiceIds = new Set(invoices.map((i) => i.id));
      const payments = snap.payments.filter((p) => p.invoice_id && invoiceIds.has(p.invoice_id));
      const paymentIds = new Set(payments.map((p) => p.id));

      for (const s of snap.subscriptions.filter((s) => subIds.has(s.id))) {
        history.push({
          at: new Date(s.created_at * 1000).toISOString(),
          kind: 'checkout',
          title: `Opened Pro checkout (${s.status === 'created' ? 'not paid' : s.status})`,
          link: dashboardLinks.subscription(s.id),
          tone: 'info',
        });
      }
      for (const p of payments) {
        const paid = isCaptured(p);
        history.push({
          at: new Date(p.created_at * 1000).toISOString(),
          kind: paid ? 'payment' : 'payment_failed',
          title: paid
            ? `Payment received${p.method ? ` (${p.method.toUpperCase()})` : ''}`
            : `Payment ${p.status}${p.error_reason ? `: ${p.error_reason.replace(/_/g, ' ')}` : ''}`,
          amount: p.amount,
          link: dashboardLinks.payment(p.id),
          tone: paid ? 'good' : 'bad',
        });
      }
      for (const r of snap.refunds.filter((r) => paymentIds.has(r.payment_id))) {
        history.push({
          at: new Date(r.created_at * 1000).toISOString(),
          kind: 'refund',
          title: `Refund ${r.status}`,
          amount: -r.amount,
          link: dashboardLinks.payment(r.payment_id),
          tone: 'bad',
        });
      }
    } catch (e) {
      warnings.push(`Razorpay: ${(e as Error).message}`);
    }
  }

  for (const e of detail.events) {
    if (razorpayOk && PAYMENT_EVENT_KINDS.has(e.kind)) continue;
    const admin = e.kind.startsWith('comp_') || ['downgrade', 'suspend', 'unsuspend'].includes(e.kind);
    history.push({
      at: e.created_at,
      kind: e.kind,
      title: e.summary,
      actor: e.actor_email,
      tone: admin ? 'admin' : /cancel|halt|pending|expire|complete/.test(e.kind) ? 'bad' : 'info',
    });
  }
  history.sort((a, b) => b.at.localeCompare(a.at));

  return ok({ ...detail, history, warnings });
}
