// POST /api/billing/webhook – Razorpay subscription events (set this URL in the Razorpay dashboard).
import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/server/supabase';
import { noteUserId, saveSubscription, verifyWebhookSignature, type RzpSubscription } from '@/lib/server/razorpay';
import { logBillingEvent } from '@/lib/server/admin';

function describeEvent(name: string, amount?: number): string {
  const rupees = typeof amount === 'number' ? ` ₹${(amount / 100).toLocaleString('en-IN')}` : '';
  switch (name) {
    case 'subscription.authenticated':
      return 'Subscription authorised at checkout';
    case 'subscription.activated':
      return 'Pro subscription activated';
    case 'subscription.charged':
      return `Payment received${rupees}`;
    case 'subscription.pending':
      return 'Renewal payment failed. Razorpay will retry';
    case 'subscription.halted':
      return 'Renewal failed several times. Subscription halted';
    case 'subscription.cancelled':
      return 'Subscription cancelled';
    case 'subscription.completed':
      return 'Subscription completed (all billing cycles done)';
    case 'subscription.paused':
      return 'Subscription paused';
    case 'subscription.resumed':
      return 'Subscription resumed';
    default:
      return `Razorpay: ${name.replace('subscription.', 'subscription ')}`;
  }
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAID_EVENTS = new Set(['subscription.activated', 'subscription.charged', 'subscription.authenticated']);

export async function POST(req: Request) {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) return NextResponse.json({ error: 'webhook not configured' }, { status: 503 });
  const raw = await req.text();
  if (raw.length > 1_000_000) return NextResponse.json({ error: 'too large' }, { status: 413 });
  if (!verifyWebhookSignature(raw, req.headers.get('x-razorpay-signature') || '')) {
    return NextResponse.json({ error: 'bad signature' }, { status: 400 });
  }

  let event: { event?: string; payload?: { subscription?: { entity?: RzpSubscription }; payment?: { entity?: { id?: string; amount?: number } } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'bad json' }, { status: 400 });
  }
  const name = event.event || '';
  const sub = event.payload?.subscription?.entity;
  if (!name.startsWith('subscription.') || !sub?.id) return NextResponse.json({ ok: true, ignored: true });

  const db = adminDb();
  if (!db) return NextResponse.json({ error: 'not configured' }, { status: 503 });

  try {
    let userId = noteUserId(sub);
    const { data: byId } = await db.from('subscriptions').select('user_id').eq('provider_subscription_id', sub.id).maybeSingle();
    if (!userId) userId = (byId?.user_id as string) ?? null;
    if (!userId) return NextResponse.json({ ok: true, ignored: 'unknown user' });

    const { data: row } = await db.from('subscriptions').select('provider_subscription_id').eq('user_id', userId).maybeSingle();
    const paid = PAID_EVENTS.has(name);
    // An event for an older subscription only matters if it is a payment
    if (row?.provider_subscription_id && row.provider_subscription_id !== sub.id && !paid) {
      return NextResponse.json({ ok: true, ignored: 'stale subscription' });
    }
    await saveSubscription(db, userId, sub, {
      paymentVerified: name === 'subscription.charged' || name === 'subscription.activated',
      cancelAtPeriodEnd: name === 'subscription.cancelled' || name === 'subscription.completed' ? true : undefined,
    });
    const payment = event.payload?.payment?.entity;
    await logBillingEvent(db, {
      userId,
      kind: name,
      summary: describeEvent(name, payment?.amount),
      detail: { subscription_id: sub.id, status: sub.status, payment_id: payment?.id ?? null, amount: payment?.amount ?? null },
      externalId: req.headers.get('x-razorpay-event-id') || null,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[billing/webhook]', name, e);
    // 500 makes Razorpay retry later
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
