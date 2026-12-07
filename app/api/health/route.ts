// GET /api/health – quick status for uptime checks (no secrets).
import { NextResponse } from 'next/server';
import index from '@/public/problems/index.json';

export const dynamic = 'force-dynamic';

export function GET() {
  return NextResponse.json(
    {
      ok: true,
      time: new Date().toISOString(),
      problems: (index as unknown[]).length,
      database: !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      judgeStorage: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
      runner: process.env.PISTON_API_URL ? 'piston' : 'paiza+wandbox',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
