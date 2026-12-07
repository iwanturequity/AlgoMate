// GET /api/admin/overview?from=&to= – users, matches, Pro counts and the upgrade funnel (from the database).
import { jsonError } from '@/lib/server/supabase';
import { ok, readRange, requireAdmin } from '@/lib/server/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if ('response' in auth) return auth.response;
  const { from, to } = readRange(new URL(req.url));
  const { data, error } = await auth.db.rpc('admin_overview', { p_from: from.toISOString(), p_to: to.toISOString() });
  if (error) {
    console.error('[admin/overview]', error.message);
    return jsonError(500, 'Could not load the dashboard numbers.');
  }
  return ok({ range: { from, to }, ...(data as object) });
}
