// GET /api/admin/status – live usage and quick checks of the services AlgoMate depends on.
import { jsonError } from '@/lib/server/supabase';
import { ok, requireAdmin } from '@/lib/server/admin';
import { razorpayMode, reportsConfigured } from '@/lib/server/razorpay-reports';
import { rzpGet } from '@/lib/server/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface Check {
  name: string;
  state: 'ok' | 'down' | 'warn' | 'unknown';
  ms?: number;
  detail: string;
  link?: string;
}

async function ping(name: string, url: string, init?: RequestInit): Promise<Check> {
  const t = Date.now();
  try {
    const r = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(6000) });
    const ms = Date.now() - t;
    if (r.status >= 500) return { name, state: 'down', ms, detail: `Answered with an error (HTTP ${r.status}).` };
    return { name, state: ms > 3000 ? 'warn' : 'ok', ms, detail: ms > 3000 ? 'Reachable but slow.' : 'Reachable.' };
  } catch {
    return { name, state: 'down', ms: Date.now() - t, detail: 'No answer within 6 seconds.' };
  }
}

function supabaseRef(): string | null {
  const m = /^https:\/\/([a-z0-9]+)\.supabase\.co/.exec(process.env.NEXT_PUBLIC_SUPABASE_URL || '');
  return m ? m[1] : null;
}

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if ('response' in auth) return auth.response;

  const t0 = Date.now();
  const { data, error } = await auth.db.rpc('admin_service_status');
  const dbMs = Date.now() - t0;
  if (error) {
    console.error('[admin/status]', error.message);
    return jsonError(500, 'Could not read the database status.');
  }

  const razorpayCheck = async (): Promise<Check> => {
    if (!reportsConfigured()) return { name: 'Payments (Razorpay)', state: 'down', detail: 'Razorpay keys are not set on the server.' };
    const t = Date.now();
    try {
      await rzpGet('/plans?count=1');
      const mode = razorpayMode();
      return {
        name: 'Payments (Razorpay)',
        state: mode === 'live' ? 'ok' : 'warn',
        ms: Date.now() - t,
        detail: mode === 'live' ? 'Live mode. Real payments are on.' : 'Test mode. No real money is taken.',
        link: 'https://dashboard.razorpay.com/app/dashboard',
      };
    } catch (e) {
      return { name: 'Payments (Razorpay)', state: 'down', ms: Date.now() - t, detail: (e as Error).message };
    }
  };

  const ref = supabaseRef();
  const [rzp, paiza, wandbox] = await Promise.all([
    razorpayCheck(),
    ping('Code runner: paiza.io', 'https://api.paiza.io/runners/get_status?id=algomate-health&api_key=guest'),
    ping('Code runner: Wandbox (backup)', 'https://wandbox.org/', { method: 'HEAD' }),
  ]);

  const turnSet = !!(process.env.TURN_URLS && (process.env.TURN_USERNAME || process.env.TURN_SHARED_SECRET)) ||
    !!(process.env.METERED_TURN_DOMAIN || process.env.CLOUDFLARE_TURN_KEY_ID);

  const checks: Check[] = [
    {
      name: 'Database (Supabase)',
      state: dbMs > 2500 ? 'warn' : 'ok',
      ms: dbMs,
      detail: dbMs > 2500 ? 'Answering slowly.' : 'Answering normally.',
      link: ref ? `https://supabase.com/dashboard/project/${ref}` : undefined,
    },
    rzp,
    {
      name: 'Payment notifications (webhook)',
      state: process.env.RAZORPAY_WEBHOOK_SECRET ? 'ok' : 'warn',
      detail: process.env.RAZORPAY_WEBHOOK_SECRET
        ? 'Set up. Renewals and cancellations update Pro automatically.'
        : 'Not set up. Renewals only update when the user opens the site.',
    },
    paiza,
    wandbox,
    {
      name: 'Video relay (TURN)',
      state: turnSet ? 'ok' : 'warn',
      detail: turnSet ? 'Configured for users on strict networks.' : 'Not configured. Some calls on strict networks may fail.',
    },
    {
      name: 'Sign-in code emails (Gmail)',
      state: 'unknown',
      detail: 'Sent by Supabase through Gmail (about 100 an hour). Sending errors appear in the Supabase auth logs.',
      link: ref ? `https://supabase.com/dashboard/project/${ref}/logs/auth-logs` : undefined,
    },
  ];

  return ok({ checkedAt: Date.now(), usage: data, checks });
}
