'use client';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { Zap, ShieldCheck, Users, BarChart, Layers, Code2 } from 'lucide-react';
import Head from 'next/head';

const features = [
  { icon: <Zap size={32} className="text-primary-500" />, title: 'Instant Idea Analysis', desc: 'Get comprehensive validation of your SaaS idea within minutes, not weeks or months of market research.' },
  { icon: <ShieldCheck size={32} className="text-primary-500" />, title: 'Six-Pillar Validation', desc: 'Analyze your idea through six core dimensions: Market, Problem, Solution, Business Model, Tech, and Team.' },
  { icon: <BarChart size={32} className="text-primary-500" />, title: 'AI-Generated Blueprints', desc: 'Receive a complete business plan, tech stack, user flow diagrams, and implementation roadmap.' },
  { icon: <Users size={32} className="text-primary-500" />, title: 'Target Customer Insights', desc: 'Understand your ideal customers and how to create a compelling value proposition.' },
  { icon: <Layers size={32} className="text-primary-500" />, title: 'Tech Stack Recommendations', desc: 'Get tailored technology recommendations based on your specific requirements and constraints.' },
  { icon: <Code2 size={32} className="text-primary-500" />, title: 'Actionable Project Plan', desc: 'Transform ideas into execution with a Kanban board of prioritized tasks to make progress fast.' },
];

export default function FeaturesPage() {
  return (
    <>
      <Head>
        <title>Features | AlgoMate</title>
        <meta name="description" content="Explore all the powerful features of AlgoMate for DSA interview prep, peer matching, and more." />
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="container mx-auto pt-24 pb-10 px-4 flex-1">
          <h1 className="text-4xl md:text-5xl font-bold text-center mb-12">Powerful Features</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
            {features.map((f, i) => (
              <div key={i} className="bg-dark-200/80 rounded-xl shadow-lg p-8 flex flex-col items-center text-center min-h-[220px] hover:scale-[1.03] transition-transform duration-200">
                <div className="w-16 h-16 rounded-full bg-primary-600/20 flex items-center justify-center mb-4 animate-fade-in">
                  {f.icon}
                </div>
                <h2 className="text-xl font-bold mb-2">{f.title}</h2>
                <p className="text-gray-400">{f.desc}</p>
              </div>
            ))}
          </div>
          <section className="mb-24">
            <h2 className="text-2xl font-bold mb-6">More About Our Features</h2>
            <div className="space-y-8">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-dark-200/60 rounded-lg p-6 animate-fade-in-up">
                  <h3 className="text-lg font-semibold mb-2">Section {i+1}</h3>
                  <p className="text-gray-400">Detailed placeholder content for feature section {i+1}. Add more text here to increase scroll height.</p>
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