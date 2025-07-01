'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const { user, signIn, error: authError } = useAuth();
  const router = useRouter();
  
  // Redirect if user is already logged in
  useEffect(() => {
    if (user) {
      router.push('/');
    }
  }, [user, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !email.includes('@')) {
      return;
    }
    
    try {
      setIsLoading(true);
      
      const { success } = await signIn(email);
      
      if (success) {
        setIsSent(true);
      }
    } catch (err) {
      console.error('Login error:', err);
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-dark-100 to-dark-200 p-4">
      <motion.div 
        className="glass-panel max-w-md w-full p-8"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Link href="/" className="inline-flex items-center mb-8 text-primary-400">
          <ArrowRight className="w-4 h-4 rotate-180 mr-2" />
          Back to home
        </Link>
        
        <h1 className="text-2xl font-bold mb-2">Sign in to AlgoMate</h1>
        <p className="text-gray-400 mb-6">Login with your email to continue</p>
        
        {!isSent ? (
          <form onSubmit={handleLogin}>
            <div className="mb-6">
              <label htmlFor="email" className="block text-sm font-medium text-gray-400 mb-2">
                Email address
              </label>
              <div className="relative">
                <input
                  id="email"
                  type="email"
                  className="glass-input w-full pl-10"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                  required
                />
                <Mail className="absolute top-3 left-3 w-4 h-4 text-gray-400" />
              </div>
              {authError && <p className="mt-2 text-sm text-red-400">{authError}</p>}
            </div>
            
            <button
              type="submit"
              className="btn-primary w-full"
              disabled={isLoading}
            >
              {isLoading ? 'Sending link...' : 'Send Magic Link'}
            </button>
            
            <p className="text-gray-500 text-xs text-center mt-4">
              We'll email you a magic link for a password-free sign in.
            </p>
          </form>
        ) : (
          <div className="text-center">
            <div className="w-16 h-16 bg-primary-600/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <Mail className="w-8 h-8 text-primary-400" />
            </div>
            
            <h2 className="text-xl font-semibold mb-2">Check your inbox</h2>
            <p className="text-gray-400 mb-6">
              We sent a login link to <span className="text-white">{email}</span>
            </p>
            
            <button 
              onClick={() => setIsSent(false)}
              className="btn-outline"
            >
              Back to login
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
} 