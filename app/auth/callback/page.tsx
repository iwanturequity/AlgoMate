'use client';
// Landing page for email confirmation links. The Supabase client finishes the sign-in from the URL.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { ErrorBox, PageLoader } from '@/components/ui';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    const desc = url.searchParams.get('error_description') || new URLSearchParams(url.hash.slice(1)).get('error_description');
    if (desc) {
      setError(desc);
      return;
    }
    if (!isSupabaseConfigured()) {
      setError('The site is not connected to its database yet.');
      return;
    }
    supabase()
      .auth.getSession()
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else router.replace(data.session ? '/dashboard' : '/login');
      });
  }, [router]);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16">
        <ErrorBox>{error}</ErrorBox>
        <Link href="/login" className="mt-4 inline-block text-sm text-brand-300 hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }
  return <PageLoader label="Signing you in…" />;
}
