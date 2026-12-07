// Server-only Supabase helpers (never import from client components).
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

let anonClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null | undefined;

// Next.js caches fetch() in GET route handlers; database reads must always be fresh
const noStoreFetch: typeof fetch = (input, init) => fetch(input, { ...init, cache: 'no-store' });
const serverOptions = { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: noStoreFetch } };

function supabaseUrl() {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
}

export function anonDb(): SupabaseClient | null {
  const url = supabaseUrl();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  anonClient ??= createClient(url, key, serverOptions);
  return anonClient;
}

/** Service-role client (bypasses row-level security). Null when the key is not configured. */
export function adminDb(): SupabaseClient | null {
  if (adminClient !== undefined) return adminClient;
  const url = supabaseUrl();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  adminClient = url && key ? createClient(url, key, serverOptions) : null;
  return adminClient;
}

export function jsonError(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export type AuthResult = { user: User } | { response: NextResponse };

/** Reads the Bearer access token and returns the signed-in user, or an error response. */
export async function requireUser(req: Request): Promise<AuthResult> {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return { response: jsonError(401, 'Please sign in first.') };
  const client = adminDb() ?? anonDb();
  if (!client) return { response: jsonError(503, 'The server is not configured yet. Please try again later.') };
  try {
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return { response: jsonError(401, 'Your session has expired. Please sign in again.') };
    return { user: data.user };
  } catch {
    return { response: jsonError(503, 'Could not check your sign-in right now. Please try again.') };
  }
}
