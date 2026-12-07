'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Code, Users, Brain, Star, ListOrdered, CheckCircle2, FileText } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import Footer from '@/components/Footer';

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  // Remove the redirect to questions page
  // We want users to see the home page regardless of login status

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="container mx-auto pt-20 pb-10 px-4">
        {/* Hero Section */}
        <div className="flex flex-col items-center text-center max-w-3xl mx-auto pt-10 pb-20">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6">
            Master DSA Interviews with <span className="text-primary-500">AlgoMate</span>
          </h1>
          <p className="text-xl text-gray-300 mb-8 max-w-2xl">
            Real-time collaborative platform for practicing data structures and algorithms interviews with peers
          </p>
          <div className="flex flex-col sm:flex-row gap-4">
            {user ? (
              <Link 
                href="/questions" 
                className="px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-md flex items-center gap-2 transition-colors text-lg"
              >
                Browse Questions
                <ArrowRight size={20} />
              </Link>
            ) : (
              <Link 
                href="/login" 
                className="px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-md flex items-center gap-2 transition-colors text-lg"
              >
                Get Started
                <ArrowRight size={20} />
              </Link>
            )}
            <Link 
              href="/find-match" 
              className="px-6 py-3 bg-dark-400 hover:bg-dark-300 text-white rounded-md transition-colors text-lg"
            >
              Find a Match
            </Link>
          </div>
        </div>
        
        {/* Features Section */}
        <div className="py-16">
          <h2 className="text-3xl font-bold text-center mb-12">Key Features</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-6 flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-full bg-primary-600/20 flex items-center justify-center mb-4">
                <Code size={28} className="text-primary-500" />
              </div>
              <h3 className="text-xl font-bold mb-3">Real-time Collaboration</h3>
              <p className="text-gray-400">
                Code together in real-time with synchronized editing, highlighting, and cursor tracking.
              </p>
            </div>
            
            <div className="p-6 flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-full bg-primary-600/20 flex items-center justify-center mb-4">
                <Brain size={28} className="text-primary-500" />
              </div>
              <h3 className="text-xl font-bold mb-3">Curated DSA Problems</h3>
              <p className="text-gray-400">
                Practice with a wide range of interview questions from easy to hard difficulty levels.
              </p>
            </div>
            
            <div className="p-6 flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-full bg-primary-600/20 flex items-center justify-center mb-4">
                <Users size={28} className="text-primary-500" />
              </div>
              <h3 className="text-xl font-bold mb-3">Peer Matching</h3>
              <p className="text-gray-400">
                Find interview partners with similar skill levels for mock interviews and practice sessions.
              </p>
            </div>
          </div>
        </div>

        {/* How It Works Section */}
        <section className="py-16 mt-4">
          <h2 className="text-3xl font-bold text-center mb-12">How It Works</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-16">
            <div className="bg-dark-200/80 rounded-xl shadow-lg p-8 flex flex-col items-center text-center min-h-[200px] hover:scale-[1.03] transition-transform duration-200">
              <div className="w-16 h-16 rounded-full bg-primary-600/20 flex items-center justify-center mb-4 animate-fade-in">
                <ListOrdered size={32} className="text-primary-500" />
              </div>
              <h2 className="text-xl font-bold mb-2">Describe Your Goal</h2>
              <p className="text-gray-400">Tell AlgoMate what DSA topic or company you want to target.</p>
            </div>
            <div className="bg-dark-200/80 rounded-xl shadow-lg p-8 flex flex-col items-center text-center min-h-[200px] hover:scale-[1.03] transition-transform duration-200">
              <div className="w-16 h-16 rounded-full bg-primary-600/20 flex items-center justify-center mb-4 animate-fade-in">
                <Brain size={32} className="text-primary-500" />
              </div>
              <h2 className="text-xl font-bold mb-2">Peer Matching AI</h2>
              <p className="text-gray-400">Our algorithm finds ideal partners and problems for your mock session.</p>
            </div>
            <div className="bg-dark-200/80 rounded-xl shadow-lg p-8 flex flex-col items-center text-center min-h-[200px] hover:scale-[1.03] transition-transform duration-200">
              <div className="w-16 h-16 rounded-full bg-primary-600/20 flex items-center justify-center mb-4 animate-fade-in">
                <CheckCircle2 size={32} className="text-primary-500" />
              </div>
              <h2 className="text-xl font-bold mb-2">Review Session</h2>
              <p className="text-gray-400">After each session, get feedback and metrics.</p>
            </div>
            <div className="bg-dark-200/80 rounded-xl shadow-lg p-8 flex flex-col items-center text-center min-h-[200px] hover:scale-[1.03] transition-transform duration-200">
              <div className="w-16 h-16 rounded-full bg-primary-600/20 flex items-center justify-center mb-4 animate-fade-in">
                <FileText size={32} className="text-primary-500" />
              </div>
              <h2 className="text-xl font-bold mb-2">Build Your Blueprint</h2>
              <p className="text-gray-400">Plan your prep using session analytics and track progress.</p>
            </div>
          </div>
        </section>
        
        {/* Premium Subscription Section */}
        <div className="py-16">
          <h2 className="text-3xl font-bold text-center mb-12">Premium Subscriptions</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-6 flex flex-col">
              <div className="text-center mb-6">
                <h3 className="text-xl font-bold mb-2">Basic</h3>
                <p className="text-4xl font-bold mb-2">Free</p>
                <p className="text-gray-400">Get started with essential features</p>
              </div>
              
              <ul className="space-y-3 mb-8 flex-grow">
                <li className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded-full bg-primary-600/20 flex items-center justify-center">
                    <span className="text-primary-500 text-xs">✓</span>
                  </div>
                  <span>Access to 50+ DSA problems</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded-full bg-primary-600/20 flex items-center justify-center">
                    <span className="text-primary-500 text-xs">✓</span>
                  </div>
                  <span>Real-time collaboration</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded-full bg-primary-600/20 flex items-center justify-center">
                    <span className="text-primary-500 text-xs">✓</span>
                  </div>
                  <span>Basic matchmaking</span>
                </li>
              </ul>
              
              <Link 
                href={user ? "/questions" : "/login"}
                className="px-4 py-2 border border-primary-600 text-primary-500 hover:bg-primary-600/10 rounded-md text-center transition-colors"
              >
                Get Started
              </Link>
            </div>
            
            <div className="p-6 flex flex-col relative">
              <div className="absolute -top-3 right-4 bg-primary-600 px-3 py-1 rounded-full text-sm font-medium">
                Popular
              </div>
              
              <div className="text-center mb-6">
                <h3 className="text-xl font-bold mb-2">Pro</h3>
                <p className="text-4xl font-bold mb-2">$9.99<span className="text-lg font-normal">/mo</span></p>
                <p className="text-gray-400">For serious interview preparation</p>
              </div>
              
              <ul className="space-y-3 mb-8 flex-grow">
                <li className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded-full bg-primary-600/20 flex items-center justify-center">
                    <span className="text-primary-500 text-xs">✓</span>
                  </div>
                  <span>All Basic features</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded-full bg-primary-600/20 flex items-center justify-center">
                    <span className="text-primary-500 text-xs">✓</span>
                  </div>
                  <span>Access to 200+ premium problems</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded-full bg-primary-600/20 flex items-center justify-center">
                    <span className="text-primary-500 text-xs">✓</span>
                  </div>
                  <span>Advanced matchmaking</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded-full bg-primary-600/20 flex items-center justify-center">
                    <span className="text-primary-500 text-xs">✓</span>
                  </div>
                  <span>Solution hints and explanations</span>
                </li>
              </ul>
              
              <Link 
                href="/subscribe"
                className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-md text-center transition-colors"
              >
                Subscribe Now
              </Link>
            </div>
            
            <div className="p-6 flex flex-col">
              <div className="text-center mb-6">
                <h3 className="text-xl font-bold mb-2">Enterprise</h3>
                <p className="text-4xl font-bold mb-2">$29.99<span className="text-lg font-normal">/mo</span></p>
                <p className="text-gray-400">For teams and organizations</p>
              </div>
              
              <ul className="space-y-3 mb-8 flex-grow">
                <li className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded-full bg-primary-600/20 flex items-center justify-center">
                    <span className="text-primary-500 text-xs">✓</span>
                  </div>
                  <span>All Pro features</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded-full bg-primary-600/20 flex items-center justify-center">
                    <span className="text-primary-500 text-xs">✓</span>
                  </div>
                  <span>Team management dashboard</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded-full bg-primary-600/20 flex items-center justify-center">
                    <span className="text-primary-500 text-xs">✓</span>
                  </div>
                  <span>Custom problem creation</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded-full bg-primary-600/20 flex items-center justify-center">
                    <span className="text-primary-500 text-xs">✓</span>
                  </div>
                  <span>Priority support</span>
                </li>
              </ul>
              
              <Link 
                href="/contact"
                className="px-4 py-2 border border-primary-600 text-primary-500 hover:bg-primary-600/10 rounded-md text-center transition-colors"
              >
                Contact Sales
              </Link>
            </div>
          </div>
        </div>
        
        {/* Testimonials Section */}
        <div className="py-16">
          <h2 className="text-3xl font-bold text-center mb-12">What Our Users Say</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-6">
              <div className="flex items-center gap-1 mb-4">
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
              </div>
              <p className="text-gray-300 mb-4">
                "AlgoMate helped me land my dream job at Google. The real-time collaboration feature made practicing with my study partner incredibly efficient."
              </p>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary-600/20 flex items-center justify-center">
                  <span className="font-bold text-primary-500">JD</span>
                </div>
                <div>
                  <p className="font-medium">Jane Doe</p>
                  <p className="text-sm text-gray-400">Software Engineer at Google</p>
                </div>
              </div>
            </div>
            
            <div className="p-6">
              <div className="flex items-center gap-1 mb-4">
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
              </div>
              <p className="text-gray-300 mb-4">
                "The curated problem set and matchmaking feature made my interview preparation much more effective. I was able to practice with peers at my skill level."
              </p>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary-600/20 flex items-center justify-center">
                  <span className="font-bold text-primary-500">JS</span>
                </div>
                <div>
                  <p className="font-medium">John Smith</p>
                  <p className="text-sm text-gray-400">Senior Developer at Amazon</p>
                </div>
              </div>
            </div>
            
            <div className="p-6">
              <div className="flex items-center gap-1 mb-4">
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
                <Star className="h-4 w-4 text-yellow-500" fill="#EAB308" />
              </div>
              <p className="text-gray-300 mb-4">
                "As a coding bootcamp instructor, I recommend AlgoMate to all my students. The collaborative environment is perfect for pair programming practice."
              </p>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary-600/20 flex items-center justify-center">
                  <span className="font-bold text-primary-500">AJ</span>
                </div>
                <div>
                  <p className="font-medium">Alex Johnson</p>
                  <p className="text-sm text-gray-400">Instructor at Tech Bootcamp</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* CTA Section */}
        <div className="py-16 text-center">
          <div className="glass-panel max-w-3xl mx-auto p-10">
            <h2 className="text-3xl font-bold mb-4">Ready to Ace Your Next Interview?</h2>
            <p className="text-xl text-gray-300 mb-8">
              Join AlgoMate today and level up your DSA interview skills.
            </p>
            <Link 
              href={user ? "/questions" : "/login"}
              className="px-8 py-4 bg-primary-600 hover:bg-primary-700 text-white rounded-md inline-flex items-center gap-2 transition-colors text-lg font-medium"
            >
              {user ? "Browse Questions" : "Get Started Now"}
              <ArrowRight size={20} />
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
} 