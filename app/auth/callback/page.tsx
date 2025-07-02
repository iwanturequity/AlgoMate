'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleAuthCallback = async () => {
      // Get the URL hash (Supabase auth puts tokens after # in URL)
      const hash = window.location.hash;
      
      try {
        // If there's a hash in the URL, it means Supabase auth is trying to set up the session
        if (hash) {
          // Let Supabase auth handle the hash and set up the session
          const { data, error } = await supabase.auth.getSession();
          
          if (error) {
            console.error('Error setting up auth session:', error);
            setError(error.message);
            router.push(`/login?error=${encodeURIComponent(error.message)}`);
            return;
          }
          
          // Debug: Check if session was created successfully
          console.log('Session established:', !!data.session);
        }
        
        // Check if we have a valid session
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (sessionError) {
          console.error('Session retrieval error:', sessionError);
          setError(sessionError.message);
          router.push(`/login?error=${encodeURIComponent(sessionError.message)}`);
          return;
        }
        
        if (session) {
          // Verify the user profile exists
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .single();
            
          if (profileError && profileError.code !== 'PGRST116') { // PGRST116 is "row not found"
            console.error('Profile verification error:', profileError);
            setError(`Profile error: ${profileError.message}`);
          }
          
          // Even if there's a profile error, redirect to home page
          // The RLS/trigger issue should be fixed on the Supabase side
          router.push('/');
        } else {
          // If no session, redirect to login
          router.push('/login');
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Authentication failed';
        console.error('Auth callback error:', error);
        setError(errorMessage);
        router.push(`/login?error=${encodeURIComponent(errorMessage)}`);
      }
    };

    handleAuthCallback();
  }, [router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <LoadingSpinner size="lg" />
      <p className="mt-4 text-gray-400">Setting up your session...</p>
      {error && (
        <div className="mt-4 p-4 bg-red-900/20 border border-red-700 rounded-md">
          <p className="text-red-400">Error: {error}</p>
          <p className="text-sm text-gray-400 mt-2">
            Please try again or contact support.
          </p>
        </div>
      )}
    </div>
  );
} 