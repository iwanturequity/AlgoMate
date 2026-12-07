// POST /api/admin/users/:id/suspend – { suspend: boolean }. A suspended account cannot sign in.
import { jsonError } from '@/lib/server/supabase';
import { logBillingEvent, ok, requireAdmin, UUID_RE } from '@/lib/server/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin(req);
  if ('response' in auth) return auth.response;
  const { db, user: actor } = auth;
  if (!UUID_RE.test(params.id)) return jsonError(400, 'Invalid user id.');
  let body: { suspend?: unknown; note?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'Invalid request.');
  }
  const suspend = body.suspend === true;
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 300) || null : null;
  if (params.id === actor.id) return jsonError(400, 'You cannot suspend your own account.');

  const { data: isAdmin } = await db.from('admin_users').select('user_id').eq('user_id', params.id).maybeSingle();
  if (isAdmin && suspend) return jsonError(400, 'Admin accounts cannot be suspended here.');

  const { data, error } = await db.auth.admin.updateUserById(params.id, { ban_duration: suspend ? '876000h' : 'none' });
  if (error || !data?.user) {
    console.error('[admin/suspend]', error?.message);
    return jsonError(error?.status === 404 ? 404 : 500, error?.status === 404 ? 'User not found.' : 'Could not change the account. Please try again.');
  }
  if (suspend) await db.from('match_queue').delete().eq('user_id', params.id);

  await logBillingEvent(db, {
    userId: params.id,
    actor,
    kind: suspend ? 'suspend' : 'unsuspend',
    summary: suspend ? 'Account suspended (cannot sign in)' : 'Account restored (can sign in again)',
    detail: { email: data.user.email ?? null, note },
  });
  return ok({ ok: true, banned_until: (data.user as { banned_until?: string }).banned_until ?? null });
}
