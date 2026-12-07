// GET /api/admin/earnings?from=&to=[&refresh=1] – money collected, refunds, fees, bank payouts (from Razorpay).
import { ok, readRange, requireAdmin } from '@/lib/server/admin';
import { buildEarnings, razorpayMode, razorpaySnapshot, reportsConfigured } from '@/lib/server/razorpay-reports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if ('response' in auth) return auth.response;
  if (!reportsConfigured()) return ok({ configured: false, mode: razorpayMode() });
  const url = new URL(req.url);
  const { from, to } = readRange(url);
  const snap = await razorpaySnapshot(url.searchParams.get('refresh') === '1');
  return ok({ configured: true, range: { from, to }, ...buildEarnings(snap, from, to) });
}
