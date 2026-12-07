// POST /api/billing/verify – confirm a finished Razorpay checkout and turn on Pro.
import { NextResponse } from 'next/server';
import { adminDb, jsonError, requireUser } from '@/lib/server/supabase';
import { logBillingEvent } from '@/lib/server/admin';
import { fetchSubscription, noteUserId, RazorpayError, razorpayConfigured, saveSubscription, verifyCheckoutSignature } from '@/lib/server/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if ('response' in auth) return auth.response;
  const { user } = auth;
  if (!razorpayConfigured()) return jsonError(503, 'Payments are not set up yet.');
  const db = adminDb();
  if (!db) return jsonError(503, 'The server is not configured yet.');

  let body: { razorpay_payment_id?: unknown; razorpay_subscription_id?: unknown; razorpay_signature?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'Invalid request.');
  }
  const paymentId = typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id : '';
  const subscriptionId = typeof body.razorpay_subscription_id === 'string' ? body.razorpay_subscription_id : '';
  const signature = typeof body.razorpay_signature === 'string' ? body.razorpay_signature : '';
  if (!verifyCheckoutSignature(paymentId, subscriptionId, signature)) {
    return jsonError(400, 'We could not confirm this payment. If money was taken, it will be refunded automatically or contact us.');
  }

  try {
    const sub = await fetchSubscription(subscriptionId);
    if (noteUserId(sub) !== user.id) return jsonError(403, 'This payment belongs to a different account.');
    await saveSubscription(db, user.id, sub, { paymentVerified: true, cancelAtPeriodEnd: false });
    await logBillingEvent(db, {
      userId: user.id,
      kind: 'checkout.verified',
      summary: 'Paid for Pro at checkout',
      detail: { subscription_id: subscriptionId, payment_id: paymentId, email: user.email ?? null },
      externalId: `verify:${paymentId}`,
    });
    return NextResponse.json({ ok: true, status: sub.status }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof RazorpayError) {
      console.error('[billing/verify] razorpay', e.status, e.message);
      return jsonError(502, 'Payment received, but we could not reach the payment service to confirm it. Refresh in a minute.');
    }
    console.error('[billing/verify]', e);
    return jsonError(500, 'Payment received, but we could not save it. Refresh in a minute.');
  }
}
