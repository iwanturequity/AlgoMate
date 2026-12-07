// POST /api/run – judge code for a problem. Requires a signed-in user (Bearer access token).
import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { JudgeInputError, MAX_CUSTOM_TESTS, problemExists, runJudge } from '@/lib/runner';
import { isLangId } from '@/lib/languages';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_BODY_BYTES = 200_000;
const MAX_CODE_CHARS = 64_000;
const RUNS_PER_MINUTE = 12;

let anonClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null | undefined;

function supabaseUrl() {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
}

function anon(): SupabaseClient | null {
  const url = supabaseUrl();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  anonClient ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return anonClient;
}

function admin(): SupabaseClient | null {
  if (adminClient !== undefined) return adminClient;
  const url = supabaseUrl();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  adminClient = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return adminClient;
}

// Fallback limiter (per server instance) for when the database limiter is unavailable
const memoryHits = new Map<string, number[]>();
function memoryAllow(userId: string): boolean {
  const now = Date.now();
  const hits = (memoryHits.get(userId) ?? []).filter((t) => now - t < 60_000);
  if (hits.length >= RUNS_PER_MINUTE) {
    memoryHits.set(userId, hits);
    return false;
  }
  hits.push(now);
  memoryHits.set(userId, hits);
  if (memoryHits.size > 5000) memoryHits.clear();
  return true;
}

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request) {
  // ---- body -------------------------------------------------------------------------
  const length = Number(req.headers.get('content-length') || 0);
  if (length > MAX_BODY_BYTES) return fail(413, 'Your code or tests are too large.');
  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_BYTES) return fail(413, 'Your code or tests are too large.');
    body = JSON.parse(text);
    if (!body || typeof body !== 'object') throw new Error('bad body');
  } catch {
    return fail(400, 'Invalid request.');
  }

  // ---- auth -------------------------------------------------------------------------
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return fail(401, 'Please sign in to run code.');
  const authClient = admin() ?? anon();
  if (!authClient) return fail(503, 'The server is not configured yet. Please try again later.');
  let userId: string;
  try {
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data.user) return fail(401, 'Your session has expired. Please sign in again.');
    userId = data.user.id;
  } catch {
    return fail(503, 'Could not check your sign-in right now. Please try again.');
  }

  // ---- validate ---------------------------------------------------------------------
  const { slug, language, code, mode, customTests, roomId } = body as {
    slug?: unknown;
    language?: unknown;
    code?: unknown;
    mode?: unknown;
    customTests?: unknown;
    roomId?: unknown;
  };
  if (typeof slug !== 'string' || !problemExists(slug)) return fail(400, 'Unknown problem.');
  if (!isLangId(language)) return fail(400, 'Unsupported language.');
  if (typeof code !== 'string' || !code.trim()) return fail(400, 'Write some code first.');
  if (code.length > MAX_CODE_CHARS) return fail(400, `Code is too long (max ${MAX_CODE_CHARS.toLocaleString()} characters).`);
  if (mode !== 'run' && mode !== 'submit') return fail(400, 'Invalid mode.');
  if (customTests !== undefined && (!Array.isArray(customTests) || customTests.length > MAX_CUSTOM_TESTS)) {
    return fail(400, `You can add up to ${MAX_CUSTOM_TESTS} custom tests.`);
  }
  if (roomId !== undefined && (typeof roomId !== 'string' || roomId.length > 40)) return fail(400, 'Invalid room.');

  // ---- rate limit -------------------------------------------------------------------
  const db = admin();
  let allowed = true;
  if (db) {
    try {
      const { data, error } = await db.rpc('consume_run_quota', { p_user: userId, p_limit: RUNS_PER_MINUTE, p_window_seconds: 60 });
      allowed = error ? memoryAllow(userId) : data !== false;
    } catch {
      allowed = memoryAllow(userId);
    }
  } else {
    allowed = memoryAllow(userId);
  }
  if (!allowed) return fail(429, 'You are running code very quickly. Please wait a few seconds and try again.');

  // ---- judge ------------------------------------------------------------------------
  let result;
  try {
    result = await runJudge({ slug, language, code, mode, customTests: customTests as unknown[][] | undefined });
  } catch (e) {
    if (e instanceof JudgeInputError) return fail(400, e.message);
    console.error('[api/run] judge failed', e);
    return fail(500, 'The judge hit an unexpected problem. Please try again.');
  }

  // ---- save submission --------------------------------------------------------------
  if (mode === 'submit' && db && result.verdict !== 'error') {
    try {
      let room: string | null = null;
      if (typeof roomId === 'string' && roomId) {
        const { data } = await db.from('room_participants').select('room_id').eq('room_id', roomId).eq('user_id', userId).maybeSingle();
        room = data ? roomId : null;
      }
      const { error } = await db.from('submissions').insert({
        user_id: userId,
        problem_slug: slug,
        room_id: room,
        language,
        verdict: result.verdict,
        passed: result.passed,
        total: result.total,
        runtime_ms: result.durationMs || null,
        code,
      });
      if (error) console.error('[api/run] could not save submission', error.message);
    } catch (e) {
      console.error('[api/run] could not save submission', e);
    }
  }

  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}

export function GET() {
  return fail(405, 'Use POST.');
}
