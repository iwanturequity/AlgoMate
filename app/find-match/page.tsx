'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import Navbar from '@/components/Navbar';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabaseClient';
import LoadingSpinner from '@/components/LoadingSpinner';
import { findMatch, joinMatchmakingQueue, leaveMatchmakingQueue } from '@/lib/matchmaker';

export default function FindMatch() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<'idle' | 'searching' | 'timeout' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Redirect to login if not authenticated
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    // Clean up function to leave the queue when component unmounts
    return () => {
      if (user) {
        leaveMatchmakingQueue(user.id).catch(err => {
          console.error('Error leaving queue on unmount:', err);
        });
      }
    };
  }, [user]);

  useEffect(() => {
    // Listen for matchmaking timeout events
    const handleTimeout = () => {
      setStatus('timeout');
    };

    document.addEventListener('matchmaking-timeout', handleTimeout);

    return () => {
      document.removeEventListener('matchmaking-timeout', handleTimeout);
    };
  }, []);

  const startMatchmaking = async () => {
    if (!user) return;

    try {
      setStatus('searching');
      setError(null);

      // Join the matchmaking queue
      const joinResult = await joinMatchmakingQueue(user);
      
      if (!joinResult.success) {
        setStatus('error');
        setError('Failed to join matchmaking queue');
        return;
      }

      console.log('Joined matchmaking queue successfully');
      
      // Set up realtime subscription for direct notifications
      const channel = supabase.channel('match-notification');
      
      channel
        .on('broadcast', { event: 'match-found' }, (payload) => {
          console.log('Received match notification:', payload);
          
          if (payload.payload?.userId === user.id && payload.payload?.roomId) {
            // Navigate to the room
            router.push(`/room/${payload.payload.roomId}`);
          }
        })
        .subscribe((status) => {
          console.log('Realtime subscription status:', status);
        });

      // Start polling for a match
      let pollCount = 0;
      const maxPolls = 15; // 30 seconds at 2-second intervals
      
      const pollInterval = setInterval(async () => {
        // Only check for match if we're still searching
        if (status === 'searching') {
          pollCount++;
          console.log(`Polling for match (${pollCount}/${maxPolls})...`);
          
          // Stop polling after max attempts to prevent infinite polling
          if (pollCount >= maxPolls) {
            clearInterval(pollInterval);
            channel.unsubscribe();
            setStatus('timeout');
            await leaveMatchmakingQueue(user.id);
            return;
          }
          
          try {
            const match = await findMatch(user.id);
            
            if (match) {
              // Clear interval and navigate to the room
              clearInterval(pollInterval);
              channel.unsubscribe();
              
              // Broadcast to the other user that a match was found
              if (match.matchedUserId) {
                channel.send({
                  type: 'broadcast',
                  event: 'match-found',
                  payload: {
                    userId: match.matchedUserId,
                    roomId: match.roomId
                  }
                });
              }
              
              router.push(`/room/${match.roomId}`);
            }
          } catch (err) {
            console.error('Error checking for match:', err);
          }
        } else {
          // Stop polling if we're not searching anymore
          clearInterval(pollInterval);
          channel.unsubscribe();
        }
      }, 2000);

      // Clean up the interval when component unmounts
      return () => {
        clearInterval(pollInterval);
        channel.unsubscribe();
      };
    } catch (err) {
      console.error('Error in matchmaking:', err);
      setStatus('error');
      setError('An error occurred during matchmaking');
    }
  };

  const cancelMatchmaking = async () => {
    if (!user) return;

    try {
      await leaveMatchmakingQueue(user.id);
      setStatus('idle');
    } catch (err) {
      console.error('Error canceling matchmaking:', err);
      setError('Failed to cancel matchmaking');
    }
  };

  const retryMatchmaking = async () => {
    setStatus('idle');
    setError(null);
    await startMatchmaking();
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="container mx-auto px-4 py-8 max-w-md">
        <h1 className="text-2xl font-bold mb-6 text-center">Find a Match</h1>
        
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
          {status === 'idle' && (
            <div className="text-center">
              <p className="mb-6 text-gray-600 dark:text-gray-300">
                Click the button below to find a partner for a coding interview session.
              </p>
              <button
                onClick={startMatchmaking}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-md transition-colors"
              >
                Start Matchmaking
              </button>
            </div>
          )}

          {status === 'searching' && (
            <div className="text-center">
              <div className="mb-6 flex flex-col items-center">
                <LoadingSpinner />
                <p className="mt-4 text-gray-600 dark:text-gray-300">
                  Searching for a match...
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                  This may take a moment. You'll be automatically paired with another user.
                </p>
              </div>
              <button
                onClick={cancelMatchmaking}
                className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-md transition-colors"
              >
                Cancel
              </button>
            </div>
          )}

          {status === 'timeout' && (
            <div className="text-center">
              <div className="mb-6">
                <svg className="w-16 h-16 text-yellow-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                </svg>
                <h2 className="text-xl font-semibold mb-2">No Match Found</h2>
                <p className="text-gray-600 dark:text-gray-300">
                  We couldn't find a match for you at this time. Please try again later.
                </p>
              </div>
              <button
                onClick={retryMatchmaking}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-md transition-colors"
              >
                Try Again
              </button>
            </div>
          )}

          {status === 'error' && (
            <div className="text-center">
              <div className="mb-6">
                <svg className="w-16 h-16 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                </svg>
                <h2 className="text-xl font-semibold mb-2">Error</h2>
                <p className="text-gray-600 dark:text-gray-300">
                  {error || 'An error occurred during matchmaking.'}
                </p>
              </div>
              <button
                onClick={retryMatchmaking}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-md transition-colors mr-2"
              >
                Try Again
              </button>
              <button
                onClick={() => router.push('/dashboard')}
                className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-md transition-colors"
              >
                Back to Dashboard
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
} 