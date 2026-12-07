'use client';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { ListOrdered, Brain, CheckCircle2, FileText } from 'lucide-react';
import Head from 'next/head';

const steps = [
  { icon: <ListOrdered size={32} className="text-primary-500" />, title: 'Describe Your Idea', desc: 'Simply enter your SaaS idea in plain language. Our AI will understand the concept and its context.' },
  { icon: <Brain size={32} className="text-primary-500" />, title: 'AI Analysis', desc: 'Our algorithm runs your idea through the six-pillar validation framework to identify strengths and weaknesses.' },
  { icon: <CheckCircle2 size={32} className="text-primary-500" />, title: 'Review Validation', desc: 'Explore a detailed validation report with scores and actionable insights for each business dimension.' },
  { icon: <FileText size={32} className="text-primary-500" />, title: 'Generate Blueprint', desc: 'With one click, create a comprehensive blueprint including tech stack, user flows, and implementation plan.' },
];

export default function HowItWorksPage() {
  return (
    <>
      <Head>
        <title>How It Works | AlgoMate</title>
        <meta name="description" content="See how AlgoMate helps you master DSA interviews step by step, from idea to execution." />
      </Head>
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="container mx-auto pt-24 pb-10 px-4 flex-1">
          <h1 className="text-4xl md:text-5xl font-bold text-center mb-12">How It Works</h1>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-16">
            {steps.map((s, i) => (
              <div key={i} className="bg-dark-200/80 rounded-xl shadow-lg p-8 flex flex-col items-center text-center min-h-[200px] hover:scale-[1.03] transition-transform duration-200">
                <div className="w-16 h-16 rounded-full bg-primary-600/20 flex items-center justify-center mb-4 animate-fade-in">
                  {s.icon}
                </div>
                <h2 className="text-xl font-bold mb-2">{s.title}</h2>
                <p className="text-gray-400">{s.desc}</p>
              </div>
            ))}
          </div>
          <section className="mb-24">
            <h2 className="text-2xl font-bold mb-6">In-Depth Process</h2>
            <div className="space-y-8">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="bg-dark-200/60 rounded-lg p-6 animate-fade-in-up">
                  <h3 className="text-lg font-semibold mb-2">Process Section {i+1}</h3>
                  <p className="text-gray-400">Detailed placeholder content for process section {i+1}. Add more text here to increase scroll height.</p>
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