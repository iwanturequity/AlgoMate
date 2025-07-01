'use client';

import { useState, useEffect, createContext, useContext } from 'react';
import { User } from '@/types/index';
import { supabase, signInWithMagicLink, signOut, getCurrentUser } from '@/lib/supabaseClient';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string) => Promise<{ success: boolean; error?: string }>;
  logOut: () => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load user on initial render
  useEffect(() => {
    const loadUser = async () => {
      try {
        setLoading(true);
        const currentUser = await getCurrentUser();
        
        if (currentUser) {
          setUser({
            id: currentUser.id,
            email: currentUser.email,
            display_name: currentUser.user_metadata?.name as string || 'User',
            avatar_url: currentUser.user_metadata?.avatar_url as string,
          });
        }
      } catch (err) {
        console.error('Error loading user:', err);
        setError(err instanceof Error ? err.message : 'Failed to load user');
      } finally {
        setLoading(false);
      }
    };

    loadUser();

    // Subscribe to auth changes
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email,
          display_name: session.user.user_metadata?.name as string || 'User',
          avatar_url: session.user.user_metadata?.avatar_url as string,
        });
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string) => {
    setError(null);
    const result = await signInWithMagicLink(email);
    
    if (!result.success && result.error) {
      setError(result.error);
    }
    
    return result;
  };

  const logOut = async () => {
    setError(null);
    const result = await signOut();
    
    if (result.success) {
      setUser(null);
    } else if (result.error) {
      setError(result.error);
    }
    
    return result;
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, signIn, logOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  
  return context;
} 