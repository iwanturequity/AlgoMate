'use client';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { Gem, Star, Briefcase } from 'lucide-react';
import Head from 'next/head';

const plans = [
  { icon: <Star size={32} className="text-primary-500" />, title: 'Basic', price: 'Free', desc: 'Get started with essential features for individuals.' },
  { icon: <Gem size={32} className="text-primary-500" />, title: 'Pro', price: '$9.99/mo', desc: 'Unlock premium features and advanced matchmaking.' },
  { icon: <Briefcase size={32} className="text-primary-500" />, title: 'Enterprise', price: '$29.99/mo', desc: 'For teams and organizations with advanced needs.' },
];

export default function PricingPage() {
  return (
    <>
      <Head>
        <title>Pricing | AlgoMate</title>
        <meta name="description" content="See AlgoMate pricing plans for individuals, pros, and teams. Compare features and choose your plan." />
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="container mx-auto pt-24 pb-10 px-4 flex-1">
          <h1 className="text-4xl md:text-5xl font-bold text-center mb-12">Pricing Plans</h1>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
            {plans.map((p, i) => (
              <div key={i} className="bg-dark-200/80 rounded-xl shadow-lg p-8 flex flex-col items-center text-center min-h-[220px] hover:scale-[1.03] transition-transform duration-200">
                <div className="w-16 h-16 rounded-full bg-primary-600/20 flex items-center justify-center mb-4 animate-fade-in">
                  {p.icon}
                </div>
                <h2 className="text-xl font-bold mb-2">{p.title}</h2>
                <p className="text-3xl font-bold mb-2">{p.price}</p>
                <p className="text-gray-400">{p.desc}</p>
              </div>
            ))}
          </div>
          <section className="mb-24">
            <h2 className="text-2xl font-bold mb-6">Compare Plans</h2>
            <div className="space-y-8">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-dark-200/60 rounded-lg p-6 animate-fade-in-up">
                  <h3 className="text-lg font-semibold mb-2">Comparison {i+1}</h3>
                  <p className="text-gray-400">Detailed placeholder content for comparison section {i+1}. Add more text here to increase scroll height.</p>
                </div>
              ))}
            </div>
          </section>
        </main>
        <Footer />
      </div>
    </>
  );
} 