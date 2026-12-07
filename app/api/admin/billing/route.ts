// GET /api/admin/billing[?refresh=1] – payments, failed payments, plans ending soon, bank payouts.
import { jsonError } from '@/lib/server/supabase';
import { ok, requireAdmin, userLabels } from '@/lib/server/admin';
import {
  dashboardLinks,
  isCaptured,
  paymentSubscriptions,
  razorpayMode,
  razorpaySnapshot,
  reportsConfigured,
  subscriptionOwners,
} from '@/lib/server/razorpay-reports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface ProRow {
  id: string;
  email: string | null;
  display_name: string | null;
  paid_status: string | null;
  paid_until: string | null;
  cancel_at_period_end: boolean;
  comp_lifetime: boolean | null;
  comp_expires_at: string | null;
  has_paid: boolean;
  has_comp: boolean;
}

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if ('response' in auth) return auth.response;
  const { db } = auth;
  const url = new URL(req.url);

  const { data: proData, error } = await db.rpc('admin_list_users', { p_search: null, p_filter: 'pro', p_limit: 200, p_offset: 0 });
  if (error) {
    console.error('[admin/billing]', error.message);
    return jsonError(500, 'Could not load billing.');
  }
  const pro = ((proData as { rows: ProRow[] }).rows ?? []) as ProRow[];
  const soon = Date.now() + 14 * 86400000;
  const endingSoon = [
    ...pro
      .filter((r) => r.has_paid && r.cancel_at_period_end && r.paid_until && new Date(r.paid_until).getTime() < soon)
      .map((r) => ({ userId: r.id, email: r.email, name: r.display_name, type: 'paid' as const, endsAt: r.paid_until! })),
    ...pro
      .filter((r) => r.has_comp && !r.comp_lifetime && r.comp_expires_at && new Date(r.comp_expires_at).getTime() < soon && !r.has_paid)
      .map((r) => ({ userId: r.id, email: r.email, name: r.display_name, type: 'complimentary' as const, endsAt: r.comp_expires_at! })),
  ].sort((a, b) => a.endsAt.localeCompare(b.endsAt));

  const { data: troubled } = await db
    .from('subscriptions')
    .select('user_id, provider_subscription_id, status, current_period_end, updated_at')
    .in('status', ['halted', 'pending'])
    .order('updated_at', { ascending: false })
    .limit(50);

  const base = {
    mode: razorpayMode(),
    pro: pro.map((r) => ({
      userId: r.id,
      email: r.email,
      name: r.display_name,
      paid: r.has_paid,
      comp: r.has_comp,
      status: r.paid_status,
      paidUntil: r.paid_until,
      renewing: r.has_paid && !r.cancel_at_period_end,
      compLifetime: !!r.comp_lifetime,
      compUntil: r.comp_expires_at,
    })),
    endingSoon,
  };

  if (!reportsConfigured()) return ok({ ...base, configured: false, payments: [], failed: [], settlements: [], troubled: troubled ?? [], warnings: [] });

  const snap = await razorpaySnapshot(url.searchParams.get('refresh') === '1');
  const owners = subscriptionOwners(snap);
  const paySub = paymentSubscriptions(snap);
  const refundedBy = new Map<string, number>();
  for (const r of snap.refunds) if (r.status !== 'failed') refundedBy.set(r.payment_id, (refundedBy.get(r.payment_id) ?? 0) + r.amount);

  const recent = [...snap.payments].sort((a, b) => b.created_at - a.created_at).slice(0, 150);
  const ids = [
    ...recent.map((p) => owners.get(paySub.get(p.id) ?? '') ?? ''),
    ...(troubled ?? []).map((t) => t.user_id as string),
  ];
  const labels = await userLabels(db, ids);

  const payments = recent.map((p) => {
    const sid = paySub.get(p.id) ?? null;
    const uid = sid ? owners.get(sid) ?? null : null;
    return {
      id: p.id,
      at: p.created_at * 1000,
      amount: p.amount,
      fee: p.fee ?? 0,
      refunded: refundedBy.get(p.id) ?? p.amount_refunded ?? 0,
      status: p.status,
      captured: isCaptured(p),
      method: p.method,
      reason: p.error_description || (p.error_reason ? p.error_reason.replace(/_/g, ' ') : null),
      userId: uid,
      email: (uid && labels[uid]?.email) || p.email || null,
      name: uid ? labels[uid]?.name ?? null : null,
      subscriptionId: sid,
      link: dashboardLinks.payment(p.id),
    };
  });

  return ok({
    ...base,
    configured: true,
    payments,
    failed: payments.filter((p) => p.status === 'failed'),
    settlements: [...snap.settlements]
      .sort((a, b) => b.created_at - a.created_at)
      .slice(0, 50)
      .map((s) => ({ id: s.id, at: s.created_at * 1000, amount: s.amount, fees: s.fees, status: s.status, utr: s.utr, link: dashboardLinks.settlement(s.id) })),
    troubled: (troubled ?? []).map((t) => ({
      userId: t.user_id,
      email: labels[t.user_id as string]?.email ?? null,
      status: t.status,
      paidUntil: t.current_period_end,
      link: t.provider_subscription_id ? dashboardLinks.subscription(t.provider_subscription_id as string) : null,
    })),
    fetchedAt: snap.at,
    warnings: snap.warnings,
  });
}
