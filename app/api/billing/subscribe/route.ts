// POST /api/billing/subscribe – start (or resume) a Pro subscription checkout for the signed-in account.
import { NextResponse } from 'next/server';
import { adminDb, jsonError, requireUser } from '@/lib/server/supabase';
import { createSubscription, fetchSubscription, RazorpayError, razorpayConfigured, saveSubscription } from '@/lib/server/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ACCESS_STATES = ['active', 'authenticated', 'pending', 'cancelled', 'halted', 'completed'];

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if ('response' in auth) return auth.response;
  const { user } = auth;
  if (user.is_anonymous) return jsonError(403, 'Create a free account first (guest accounts cannot subscribe).');
  if (!razorpayConfigured()) return jsonError(503, 'Payments are not set up yet. Please try again later.');
  const db = adminDb();
  if (!db) return jsonError(503, 'The server is not configured yet. Please try again later.');

  try {
    const { data: row } = await db
      .from('subscriptions')
      .select('provider_subscription_id, status, current_period_end, cancel_at_period_end')
      .eq('user_id', user.id)
      .maybeSingle();

    const paidUntil = row?.current_period_end ? new Date(row.current_period_end as string).getTime() : 0;
    if (row && ACCESS_STATES.includes(row.status as string) && paidUntil > Date.now()) {
      const until = new Date(paidUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
      return jsonError(
        409,
        row.cancel_at_period_end
          ? `Your Pro plan is already paid until ${until}. You can subscribe again after that date.`
          : `You already have Pro (renews on ${until}).`,
      );
    }

    if (row?.provider_subscription_id) {
      let existing = null;
      try {
        existing = await fetchSubscription(row.provider_subscription_id as string);
      } catch {
        // could not check; create a new one below
      }
      // Renewed without us hearing about it (no webhook): refresh instead of charging twice
      if (existing && (existing.status === 'active' || existing.status === 'authenticated')) {
        await saveSubscription(db, user.id, existing);
        return jsonError(409, 'You already have Pro. Refresh the page to see it.');
      }
      // Reuse a checkout that was opened but not paid
      if (existing && existing.status === 'created' && existing.plan_id === process.env.RAZORPAY_PLAN_ID) {
        return NextResponse.json(checkoutPayload(existing.id, user.email), { headers: { 'Cache-Control': 'no-store' } });
      }
    }

    // subscriptions.user_id references profiles
    await db
      .from('profiles')
      .upsert({ id: user.id, display_name: 'Player-' + user.id.replace(/-/g, '').slice(0, 5) }, { onConflict: 'id', ignoreDuplicates: true });

    const sub = await createSubscription(user.id);
    await saveSubscription(db, user.id, sub, { cancelAtPeriodEnd: false });
    return NextResponse.json(checkoutPayload(sub.id, user.email), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof RazorpayError) {
      console.error('[billing/subscribe] razorpay', e.status, e.message);
      return jsonError(502, 'The payment service is not available right now. Please try again in a minute.');
    }
    console.error('[billing/subscribe]', e);
    return jsonError(500, 'Could not start the payment. Please try again.');
  }
}

function checkoutPayload(subscriptionId: string, email: string | undefined) {
  return {
    subscriptionId,
    keyId: process.env.RAZORPAY_KEY_ID,
    email: email ?? null,
  };
}
