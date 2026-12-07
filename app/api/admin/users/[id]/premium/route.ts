// POST /api/admin/users/:id/premium – complimentary Pro and downgrades.
// Body: { action: 'extend', days } | { action: 'set_date', date: 'YYYY-MM-DD' } | { action: 'lifetime' }
//     | { action: 'revoke' } | { action: 'downgrade', when: 'period_end' | 'now' }   (+ optional note)
import { jsonError } from '@/lib/server/supabase';
import { endOfIstDay, istDate, logBillingEvent, ok, requireAdmin, UUID_RE } from '@/lib/server/admin';
import { cancelSubscription, RazorpayError, razorpayConfigured, saveSubscription } from '@/lib/server/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DAY = 86400000;
const PAID_STATES = ['active', 'authenticated', 'pending', 'cancelled', 'halted', 'completed'];

interface Grant {
  user_id: string;
  lifetime: boolean;
  expires_at: string | null;
}
interface Sub {
  provider_subscription_id: string | null;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
}

function grantActive(g: Grant | null): boolean {
  return !!g && (g.lifetime || (!!g.expires_at && new Date(g.expires_at).getTime() > Date.now()));
}

function paidActive(s: Sub | null): boolean {
  return !!s && PAID_STATES.includes(s.status) && !!s.current_period_end && new Date(s.current_period_end).getTime() > Date.now();
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin(req);
  if ('response' in auth) return auth.response;
  const { db, user: actor } = auth;
  const userId = params.id;
  if (!UUID_RE.test(userId)) return jsonError(400, 'Invalid user id.');

  let body: { action?: unknown; days?: unknown; date?: unknown; when?: unknown; note?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'Invalid request.');
  }
  const action = typeof body.action === 'string' ? body.action : '';
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 300) || null : null;

  const { data: target, error: te } = await db.auth.admin.getUserById(userId);
  if (te || !target?.user) return jsonError(404, 'User not found.');
  const email = target.user.email ?? null;
  if (target.user.is_anonymous && action !== 'revoke' && action !== 'downgrade') {
    return jsonError(400, 'This is a guest account. Guests cannot use matchmaking, so ask them to add an email first.');
  }

  // premium_grants.user_id references profiles
  await db
    .from('profiles')
    .upsert({ id: userId, display_name: (email?.split('@')[0] || 'Player-' + userId.replace(/-/g, '').slice(0, 5)).slice(0, 40) }, { onConflict: 'id', ignoreDuplicates: true });

  const [{ data: grantRow }, { data: subRow }] = await Promise.all([
    db.from('premium_grants').select('user_id, lifetime, expires_at').eq('user_id', userId).maybeSingle(),
    db.from('subscriptions').select('provider_subscription_id, status, current_period_end, cancel_at_period_end').eq('user_id', userId).maybeSingle(),
  ]);
  const grant = (grantRow as Grant | null) ?? null;
  const sub = (subRow as Sub | null) ?? null;
  const now = new Date();
  const base = { userId, actor, detail: { email, note } as Record<string, unknown> };

  const saveGrant = async (lifetime: boolean, expiresAt: Date | null) => {
    const { error } = await db.from('premium_grants').upsert(
      {
        user_id: userId,
        lifetime,
        expires_at: lifetime ? null : expiresAt!.toISOString(),
        granted_by: actor.id,
        note,
        updated_at: now.toISOString(),
      },
      { onConflict: 'user_id' },
    );
    if (error) throw new Error(error.message);
  };

  try {
    switch (action) {
      case 'extend': {
        const days = Math.floor(Number(body.days));
        if (!Number.isFinite(days) || days < 1 || days > 3650) return jsonError(400, 'Enter a number of days from 1 to 3650.');
        if (grant?.lifetime) return jsonError(409, 'This user already has lifetime Pro.');
        const active = grantActive(grant);
        const start = active && grant?.expires_at ? new Date(grant.expires_at) : now;
        const until = new Date(start.getTime() + days * DAY);
        await saveGrant(false, until);
        await logBillingEvent(db, {
          ...base,
          kind: active ? 'comp_extend' : 'comp_grant',
          summary: active
            ? `Complimentary Pro extended by ${days} day${days === 1 ? '' : 's'}, now until ${istDate(until)}`
            : `Complimentary Pro granted for ${days} day${days === 1 ? '' : 's'}, until ${istDate(until)}`,
          detail: { ...base.detail, days, expires_at: until.toISOString(), previous_expires_at: grant?.expires_at ?? null },
        });
        break;
      }
      case 'set_date': {
        const until = typeof body.date === 'string' ? endOfIstDay(body.date) : null;
        if (!until) return jsonError(400, 'Pick a valid date.');
        if (until.getTime() <= Date.now()) return jsonError(400, 'Pick a date in the future.');
        if (until.getTime() > Date.now() + 3650 * DAY) return jsonError(400, 'Pick a date within 10 years, or use lifetime Pro.');
        const wasLifetime = !!grant?.lifetime;
        await saveGrant(false, until);
        await logBillingEvent(db, {
          ...base,
          kind: 'comp_set_date',
          summary: `Complimentary Pro set to end on ${istDate(until)}${wasLifetime ? ' (was lifetime)' : ''}`,
          detail: { ...base.detail, expires_at: until.toISOString(), previous_expires_at: grant?.expires_at ?? null, was_lifetime: wasLifetime },
        });
        break;
      }
      case 'lifetime': {
        if (grant?.lifetime) return jsonError(409, 'This user already has lifetime Pro.');
        await saveGrant(true, null);
        await logBillingEvent(db, {
          ...base,
          kind: 'comp_lifetime',
          summary: 'Lifetime Pro granted',
          detail: { ...base.detail, previous_expires_at: grant?.expires_at ?? null },
        });
        break;
      }
      case 'revoke': {
        if (!grantActive(grant)) return jsonError(400, 'This user has no complimentary Pro to revoke.');
        const { error } = await db.from('premium_grants').delete().eq('user_id', userId);
        if (error) throw new Error(error.message);
        await logBillingEvent(db, {
          ...base,
          kind: 'comp_revoke',
          summary: `Complimentary Pro revoked${grant?.lifetime ? ' (was lifetime)' : grant?.expires_at ? ` (was until ${istDate(grant.expires_at)})` : ''}${paidActive(sub) ? '. Paid Pro continues.' : ''}`,
          detail: { ...base.detail, was_lifetime: !!grant?.lifetime, previous_expires_at: grant?.expires_at ?? null },
        });
        break;
      }
      case 'downgrade': {
        const when = body.when === 'now' ? 'now' : 'period_end';
        const hadComp = grantActive(grant);
        const hadPaid = paidActive(sub);
        if (!hadComp && !hadPaid) return jsonError(400, 'This user is already on the Free plan.');
        if (grant) {
          const { error } = await db.from('premium_grants').delete().eq('user_id', userId);
          if (error) throw new Error(error.message);
        }
        let effective = now;
        let paidNote = '';
        if (hadPaid && sub?.provider_subscription_id) {
          if (!razorpayConfigured()) return jsonError(503, 'Payments are not set up on this server, so the paid plan cannot be stopped here.');
          const sid = sub.provider_subscription_id;
          if (when === 'now') {
            let rzp = null;
            if (!['cancelled', 'completed', 'expired'].includes(sub.status)) rzp = await cancelSubscription(sid, false);
            if (rzp) await saveSubscription(db, userId, rzp, { cancelAtPeriodEnd: true });
            const { error } = await db
              .from('subscriptions')
              .update({ current_period_end: now.toISOString(), cancel_at_period_end: true, updated_at: now.toISOString() })
              .eq('user_id', userId);
            if (error) throw new Error(error.message);
            paidNote = 'Paid plan stopped right away (no automatic refund).';
          } else {
            effective = new Date(sub.current_period_end!);
            if (!sub.cancel_at_period_end && !['cancelled', 'completed', 'expired'].includes(sub.status)) {
              let rzp;
              try {
                rzp = await cancelSubscription(sid, true);
              } catch (e) {
                if (!(e instanceof RazorpayError) || e.status >= 500) throw e;
                rzp = await cancelSubscription(sid, false);
              }
              await saveSubscription(db, userId, rzp, { cancelAtPeriodEnd: true });
              const { data: after } = await db.from('subscriptions').select('current_period_end').eq('user_id', userId).maybeSingle();
              if (after?.current_period_end) effective = new Date(after.current_period_end as string);
            }
            paidNote = `Renewal stopped. Paid Pro ends on ${istDate(effective)}.`;
          }
        }
        await logBillingEvent(db, {
          ...base,
          kind: 'downgrade',
          summary: `Downgraded to Free${effective.getTime() > now.getTime() + 60000 ? ` from ${istDate(effective)}` : ' now'}.${hadComp ? ' Complimentary Pro removed.' : ''}${paidNote ? ' ' + paidNote : ''}`,
          detail: {
            ...base.detail,
            when,
            effective_at: effective.toISOString(),
            had_comp: hadComp,
            had_paid: hadPaid,
            subscription_id: sub?.provider_subscription_id ?? null,
          },
        });
        break;
      }
      default:
        return jsonError(400, 'Unknown action.');
    }
  } catch (e) {
    if (e instanceof RazorpayError) {
      console.error('[admin/premium] razorpay', e.status, e.message);
      return jsonError(502, `Razorpay refused the change: ${e.message}`);
    }
    console.error('[admin/premium]', action, e);
    return jsonError(500, 'Could not save the change. Please try again.');
  }

  return ok({ ok: true });
}
