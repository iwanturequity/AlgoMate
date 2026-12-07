// GET /api/admin/me – is the signed-in account an admin?
import { ok, requireAdmin } from '@/lib/server/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if ('response' in auth) return auth.response;
  return ok({ admin: true, role: auth.role, email: auth.user.email ?? null, id: auth.user.id });
}
