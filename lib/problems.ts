'use client';
// Problem statements are static JSON files in /public/problems (hidden tests stay on the server).
import type { Signature } from './languages';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface ProblemSummary {
  slug: string;
  title: string;
  difficulty: Difficulty;
  topics: string[];
  position: number;
}

export interface ProblemExample {
  input: Record<string, unknown>;
  output: unknown;
  explanation?: string;
}

export interface Problem {
  slug: string;
  title: string;
  difficulty: Difficulty;
  topics: string[];
  description: string;
  constraints: string[];
  hints: string[];
  signature: Signature;
  compare: string;
  examples: ProblemExample[];
}

let indexPromise: Promise<ProblemSummary[]> | null = null;
const problemCache = new Map<string, Promise<Problem>>();

export function loadProblemIndex(): Promise<ProblemSummary[]> {
  if (!indexPromise) {
    indexPromise = fetch('/problems/index.json')
      .then((r) => {
        if (!r.ok) throw new Error('Could not load the problem list');
        return r.json() as Promise<ProblemSummary[]>;
      })
      .catch((e) => {
        indexPromise = null;
        throw e;
      });
  }
  return indexPromise;
}

export function loadProblem(slug: string): Promise<Problem> {
  let p = problemCache.get(slug);
  if (!p) {
    p = fetch(`/problems/${encodeURIComponent(slug)}.json`)
      .then((r) => {
        if (r.status === 404) throw new Error('Problem not found');
        if (!r.ok) throw new Error('Could not load the problem');
        return r.json() as Promise<Problem>;
      })
      .catch((e) => {
        problemCache.delete(slug);
        throw e;
      });
    problemCache.set(slug, p);
  }
  return p;
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
