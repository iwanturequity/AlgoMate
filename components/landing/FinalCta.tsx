'use client';
// Closing call to action with a slowly spinning 3D cube of DSA glyphs.
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Reveal } from './motion';

const FACES = [
  { label: '</>', transform: 'rotateY(0deg) translateZ(56px)' },
  { label: 'O(n)', transform: 'rotateY(90deg) translateZ(56px)' },
  { label: 'DP', transform: 'rotateY(180deg) translateZ(56px)' },
  { label: 'BFS', transform: 'rotateY(-90deg) translateZ(56px)' },
  { label: '{ }', transform: 'rotateX(90deg) translateZ(56px)' },
  { label: '[ ]', transform: 'rotateX(-90deg) translateZ(56px)' },
];

function CodeCube() {
  const reduce = !!useReducedMotion();
  return (
    <div className="mx-auto h-28 w-28 [perspective:600px]" aria-hidden>
      <motion.div
        className="relative h-full w-full [transform-style:preserve-3d]"
        initial={{ rotateX: -20, rotateY: 30 }}
        animate={reduce ? undefined : { rotateX: [-20, 340], rotateY: [30, 390] }}
        transition={reduce ? undefined : { duration: 24, repeat: Infinity, ease: 'linear' }}
      >
        {FACES.map((f) => (
          <div
            key={f.label}
            className="absolute inset-0 flex items-center justify-center rounded-2xl border border-brand-300/40 bg-[linear-gradient(135deg,rgba(99,102,241,0.55),rgba(217,70,239,0.28)),linear-gradient(#151924,#151924)] font-mono text-xl font-bold text-white shadow-[inset_0_0_30px_rgba(165,180,252,0.25)] [backface-visibility:hidden]"
            style={{ transform: f.transform }}
          >
            {f.label}
          </div>
        ))}
      </motion.div>
    </div>
  );
}

export function FinalCta() {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-24">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl border border-ink-700 bg-ink-900/70 px-6 py-16 text-center sm:px-12">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-brand-500/25 via-transparent to-fuchsia-500/15" />
          <div className="pointer-events-none absolute inset-0 bg-grid opacity-50 [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]" />
          <div className="relative">
            <CodeCube />
            <h2 className="mt-12 text-3xl font-semibold tracking-tight text-white sm:text-5xl">Ready for your next mock interview?</h2>
            <p className="mx-auto mt-4 max-w-xl text-slate-400">
              It takes ten seconds to start. Your first 7 matches are free, with no card needed. After that,{' '}
              <Link href="/pricing" className="text-brand-300 hover:underline">
                Pro
              </Link>{' '}
              gives unlimited matches.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <motion.div whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }}>
                <Link href="/match" className="btn-primary btn-shine px-6 py-3 text-base">
                  Find a partner now <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }}>
                <Link href="/problems" className="btn-secondary px-6 py-3 text-base">
                  Browse problems
                </Link>
              </motion.div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
