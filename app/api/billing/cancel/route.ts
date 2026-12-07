// POST /api/billing/cancel – stop renewals. Pro stays on until the end of the paid month.
import { NextResponse } from 'next/server';
import { adminDb, jsonError, requireUser } from '@/lib/server/supabase';
import { logBillingEvent } from '@/lib/server/admin';
import { cancelSubscription, RazorpayError, razorpayConfigured, saveSubscription } from '@/lib/server/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if ('response' in auth) return auth.response;
  const { user } = auth;
  if (!razorpayConfigured()) return jsonError(503, 'Payments are not set up yet.');
  const db = adminDb();
  if (!db) return jsonError(503, 'The server is not configured yet.');

  const { data: row } = await db
    .from('subscriptions')
    .select('provider_subscription_id, status')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!row?.provider_subscription_id || ['cancelled', 'completed', 'expired', 'created'].includes(row.status as string)) {
    return jsonError(400, 'You have no active subscription to cancel.');
  }

  try {
    let sub;
    try {
      sub = await cancelSubscription(row.provider_subscription_id as string, true);
    } catch (e) {
      // Subscriptions that are not "active" yet can only be cancelled right away
      if (!(e instanceof RazorpayError) || e.status >= 500) throw e;
      sub = await cancelSubscription(row.provider_subscription_id as string, false);
    }
    await saveSubscription(db, user.id, sub, { cancelAtPeriodEnd: true });
    await logBillingEvent(db, {
      userId: user.id,
      kind: 'user_cancel',
      summary: 'User turned off renewal',
      detail: { subscription_id: sub.id, status: sub.status, email: user.email ?? null },
    });
    return NextResponse.json({ ok: true, status: sub.status }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof RazorpayError) {
      console.error('[billing/cancel] razorpay', e.status, e.message);
      return jsonError(502, 'Could not reach the payment service. Please try again.');
    }
    console.error('[billing/cancel]', e);
    return jsonError(500, 'Could not cancel right now. Please try again.');
  }
}
