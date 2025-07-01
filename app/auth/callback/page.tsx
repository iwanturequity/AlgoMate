'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    const handleAuthCallback = async () => {
      // Get the URL hash (Supabase auth puts tokens after # in URL)
      const hash = window.location.hash;
      
      try {
        // If there's a hash in the URL, it means Supabase auth is trying to set up the session
        if (hash) {
          // Let Supabase auth handle the hash and set up the session
          const { error } = await supabase.auth.getSession();
          
          if (error) {
            console.error('Error setting up auth session:', error);
            router.push('/login?error=Authentication failed');
            return;
          }
        }
        
        // Check if we have a valid session
        const { data: { session } } = await supabase.auth.getSession();
        
        if (session) {
          // If we have a session, redirect to dashboard
          router.push('/dashboard');
        } else {
          // If no session, redirect to login
          router.push('/login');
        }
      } catch (error) {
        console.error('Auth callback error:', error);
        router.push('/login?error=Authentication failed');
      }
    };

    handleAuthCallback();
  }, [router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <LoadingSpinner size="lg" />
      <p className="mt-4 text-gray-400">Setting up your session...</p>
    </div>
  );
} 