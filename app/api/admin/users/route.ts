// GET /api/admin/users?q=&filter=&page= – search accounts.
import { jsonError } from '@/lib/server/supabase';
import { ok, requireAdmin } from '@/lib/server/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const FILTERS = new Set(['all', 'pro', 'paid', 'comp', 'free', 'guest', 'suspended']);
const PAGE_SIZE = 25;

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if ('response' in auth) return auth.response;
  const url = new URL(req.url);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 120);
  const filter = FILTERS.has(url.searchParams.get('filter') || '') ? url.searchParams.get('filter')! : 'all';
  const page = Math.max(1, Math.min(10000, Number(url.searchParams.get('page')) || 1));
  const { data, error } = await auth.db.rpc('admin_list_users', {
    p_search: q || null,
    p_filter: filter,
    p_limit: PAGE_SIZE,
    p_offset: (page - 1) * PAGE_SIZE,
  });
  if (error) {
    console.error('[admin/users]', error.message);
    return jsonError(500, 'Could not load users.');
  }
  const { total, rows } = data as { total: number; rows: unknown[] };
  return ok({ total, rows, page, pageSize: PAGE_SIZE });
}
