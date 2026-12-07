'use client';
// Browser Supabase client (one per tab).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
}

export function supabase(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase is not configured (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).');
  client = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    // worker: heartbeats run in a Web Worker so background tabs (throttled timers) stay connected
    realtime: { params: { eventsPerSecond: 40 }, worker: true },
  });
  return client;
}

/** Human-friendly text for Supabase / network errors. */
export function errorText(e: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!e) return fallback;
  const msg = typeof e === 'string' ? e : (e as { message?: string }).message;
  if (!msg) return fallback;
  if (/failed to fetch|network/i.test(msg)) return 'Network problem. Check your connection and try again.';
  if (/invalid login credentials/i.test(msg)) return 'Wrong email or password.';
  if (/token has expired or is invalid|otp.*(expired|invalid)/i.test(msg)) return 'That code is wrong or has expired. Use the newest email, or send a new code.';
  const wait = msg.match(/after (\d+) seconds?/i);
  if (wait) return `Please wait ${wait[1]} seconds before asking for another code.`;
  if (/email rate limit/i.test(msg)) return 'Too many emails were sent. Please wait a few minutes and try again.';
  if (/error sending .*email/i.test(msg)) return 'We could not send the email right now. Please try again in a minute.';
  if (/invalid format|validate email/i.test(msg)) return 'Please enter a valid email address.';
  if (/signups not allowed/i.test(msg)) return 'New sign-ups are turned off right now.';
  if (/user already registered/i.test(msg)) return 'An account with this email already exists. Sign in instead.';
  if (/rate limit/i.test(msg)) return 'Too many attempts. Please wait a minute and try again.';
  if (/password should be at least/i.test(msg)) return 'Password must be at least 6 characters.';
  return msg;
}
