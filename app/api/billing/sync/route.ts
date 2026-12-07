// POST /api/billing/sync – refresh the signed-in user's subscription from Razorpay
// (catches renewals and cancellations even when no webhook is configured).
import { NextResponse } from 'next/server';
import { adminDb, jsonError, requireUser } from '@/lib/server/supabase';
import { fetchSubscription, RazorpayError, razorpayConfigured, saveSubscription } from '@/lib/server/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if ('response' in auth) return auth.response;
  const { user } = auth;
  const db = adminDb();
  if (!db || !razorpayConfigured()) return NextResponse.json({ ok: true, changed: false });

  try {
    const { data: row } = await db
      .from('subscriptions')
      .select('provider_subscription_id, status, current_period_end')
      .eq('user_id', user.id)
      .maybeSingle();
    if (!row?.provider_subscription_id) return NextResponse.json({ ok: true, changed: false });
    const sub = await fetchSubscription(row.provider_subscription_id as string);
    const before = `${row.status}|${row.current_period_end ? new Date(row.current_period_end as string).getTime() : ''}`;
    await saveSubscription(db, user.id, sub);
    const after = `${sub.status}|${sub.current_end ? sub.current_end * 1000 : ''}`;
    return NextResponse.json({ ok: true, changed: before !== after, status: sub.status }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof RazorpayError) return jsonError(502, 'Could not reach the payment service.');
    console.error('[billing/sync]', e);
    return jsonError(500, 'Could not refresh your plan.');
  }
}
