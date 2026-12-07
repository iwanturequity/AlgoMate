// GET /api/turn – ICE servers for video calls (signed-in users only).
// A TURN relay lets calls work on strict networks (offices, colleges, some mobile data).
// Supported providers, first match wins:
//   1. Static TURN (any provider, e.g. ExpressTURN, Metered, self-hosted coturn):
//        TURN_URLS="turn:host:3478,turn:host:443?transport=tcp" + TURN_USERNAME + TURN_CREDENTIAL
//      or TURN_URLS + TURN_SHARED_SECRET (coturn "static-auth-secret": short-lived per-user credentials)
//   2. Metered:    METERED_TURN_DOMAIN (yourapp.metered.live) + METERED_TURN_API_KEY
//   3. Cloudflare: CLOUDFLARE_TURN_KEY_ID + CLOUDFLARE_TURN_API_TOKEN
// Without any of these, only STUN is returned (direct calls still work on most networks).
import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ice = { urls: string | string[]; username?: string; credential?: string };

const STUN: Ice[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const TTL_SECONDS = 6 * 3600;

const hits = new Map<string, number[]>();
function allow(userId: string): boolean {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 20) return false;
  recent.push(now);
  hits.set(userId, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}

// Browsers block port 53, and those entries only slow down gathering
function cleanUrls(urls: string | string[]): string[] {
  return (Array.isArray(urls) ? urls : [urls]).filter((u) => typeof u === 'string' && !/:53(\?|$)/.test(u));
}

function onlyRelays(list: Ice[]): Ice[] {
  return list
    .map((s) => ({ ...s, urls: cleanUrls(s.urls) }))
    .filter((s) => s.urls.some((u) => u.startsWith('turn')));
}

function staticServers(userId: string): Ice[] | null {
  const urls = (process.env.TURN_URLS || '').split(',').map((u) => u.trim()).filter(Boolean);
  if (!urls.length) return null;
  const secret = process.env.TURN_SHARED_SECRET;
  if (secret) {
    const username = `${Math.floor(Date.now() / 1000) + TTL_SECONDS}:${userId}`;
    const credential = createHmac('sha1', secret).update(username).digest('base64');
    return [{ urls, username, credential }];
  }
  if (process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
    return [{ urls, username: process.env.TURN_USERNAME, credential: process.env.TURN_CREDENTIAL }];
  }
  return null;
}

async function meteredServers(): Promise<Ice[] | null> {
  const domain = process.env.METERED_TURN_DOMAIN;
  const key = process.env.METERED_TURN_API_KEY;
  if (!domain || !key) return null;
  const res = await fetch(`https://${domain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(key)}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`metered ${res.status}`);
  const data = (await res.json()) as Ice[] | { iceServers?: Ice[] };
  return Array.isArray(data) ? data : data.iceServers ?? [];
}

async function cloudflareServers(): Promise<Ice[] | null> {
  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID;
  const token = process.env.CLOUDFLARE_TURN_API_TOKEN;
  if (!keyId || !token) return null;
  const res = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ttl: TTL_SECONDS }),
    cache: 'no-store',
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`cloudflare ${res.status}`);
  const data = (await res.json()) as { iceServers?: Ice | Ice[] };
  return Array.isArray(data.iceServers) ? data.iceServers : data.iceServers ? [data.iceServers] : [];
}

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if ('response' in auth) return auth.response;
  const headers = { 'Cache-Control': 'private, no-store' };
  const fallback = () => NextResponse.json({ iceServers: STUN, relay: false }, { headers });
  if (!allow(auth.user.id)) return fallback();

  const providers: Array<() => Ice[] | null | Promise<Ice[] | null>> = [() => staticServers(auth.user.id), meteredServers, cloudflareServers];
  for (const get of providers) {
    try {
      const list = await get();
      if (!list) continue;
      const relays = onlyRelays(list);
      if (relays.length) return NextResponse.json({ iceServers: [...STUN, ...relays], relay: true, ttl: TTL_SECONDS }, { headers });
    } catch (e) {
      console.error('[api/turn]', e instanceof Error ? e.message : e);
    }
  }
  return fallback();
}
