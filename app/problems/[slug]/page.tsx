import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import index from '@/public/problems/index.json';
import { SoloWorkspace } from '@/components/SoloWorkspace';

interface Summary {
  slug: string;
  title: string;
  difficulty: string;
}

const PROBLEMS = index as Summary[];

export function generateStaticParams() {
  return PROBLEMS.map((p) => ({ slug: p.slug }));
}

export const dynamicParams = false;

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const p = PROBLEMS.find((x) => x.slug === params.slug);
  if (!p) return { title: 'Problem not found' };
  return {
    title: p.title,
    description: `Solve “${p.title}” (${p.difficulty}) alone or with a partner in a shared editor, with instant judging in Python, C++, Java, JavaScript and TypeScript.`,
  };
}

export default function ProblemPage({ params }: { params: { slug: string } }) {
  if (!PROBLEMS.some((p) => p.slug === params.slug)) notFound();
  return <SoloWorkspace slug={params.slug} />;
}
