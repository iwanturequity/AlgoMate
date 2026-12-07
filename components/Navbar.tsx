'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Code2, User, LogOut, ChevronDown, BookOpen, Users, LayoutDashboard } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

export default function Navbar() {
  const { user, logOut } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const handleLogout = async () => {
    await logOut();
    setIsMenuOpen(false);
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-10 px-6 py-4 bg-dark-100/80 backdrop-blur-lg border-b border-gray-800/30">
      <div className="container mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 text-primary-400 font-bold text-xl">
          <Code2 className="h-6 w-6" />
          <span className="glow-text glow-text-primary">AlgoMate</span>
        </Link>
        
        {user ? (
          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-6">
              <Link href="/questions" className="text-gray-300 hover:text-white transition-colors flex items-center gap-2">
                <BookOpen size={18} />
                <span>Questions</span>
              </Link>
              <Link href="/find-match" className="text-gray-300 hover:text-white transition-colors flex items-center gap-2">
                <Users size={18} />
                <span>Find Match</span>
              </Link>
              <Link href="/dashboard" className="text-gray-300 hover:text-white transition-colors flex items-center gap-2">
                <LayoutDashboard size={18} />
                <span>Dashboard</span>
              </Link>
              <Link href="/features" className="text-gray-300 hover:text-white transition-colors flex items-center gap-2">
                <span>Features</span>
              </Link>
              <Link href="/how-it-works" className="text-gray-300 hover:text-white transition-colors flex items-center gap-2">
                <span>How It Works</span>
              </Link>
              <Link href="/pricing" className="text-gray-300 hover:text-white transition-colors flex items-center gap-2">
                <span>Pricing</span>
              </Link>
            </div>
            
            <div className="relative">
              <button 
                onClick={toggleMenu}
                className="flex items-center gap-2 px-3 py-1.5 rounded-md hover:bg-dark-300 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-primary-600/20 flex items-center justify-center text-primary-500 font-bold">
                  {user.display_name?.[0] || (user.email && user.email[0]) || 'U'}
                </div>
                <ChevronDown className={`h-4 w-4 transition-transform ${isMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              
              {isMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 glass-panel py-2">
                  <div className="px-4 py-2 border-b border-gray-800/30">
                    <p className="font-medium">{user.display_name || (user.email && user.email.split('@')[0]) || 'User'}</p>
                    <p className="text-sm text-gray-400 truncate">{user.email}</p>
                  </div>
                  
                  <div className="py-2 border-b border-gray-800/30">
                    <Link 
                      href="/dashboard" 
                      className="flex items-center gap-2 px-4 py-2 hover:bg-dark-300 transition-colors"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      <LayoutDashboard size={16} />
                      <span>Dashboard</span>
                    </Link>
                    
                    <Link 
                      href="/questions" 
                      className="flex items-center gap-2 px-4 py-2 hover:bg-dark-300 transition-colors"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      <BookOpen size={16} />
                      <span>Questions</span>
                    </Link>
                    
                    <Link 
                      href="/find-match" 
                      className="flex items-center gap-2 px-4 py-2 hover:bg-dark-300 transition-colors"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      <Users size={16} />
                      <span>Find Match</span>
                    </Link>
                  </div>
                  
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-2 text-left hover:bg-dark-300 transition-colors text-red-400"
                  >
                    <LogOut size={16} />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <Link 
            href="/login" 
            className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-md transition-colors"
          >
            Sign In
          </Link>
        )}
      </div>
    </nav>
  );
} 