'use client';
// "How it works": three cards that swing in from a 3D angle, joined by a line that draws itself.
import { motion, useReducedMotion } from 'framer-motion';
import { Code2, UserPlus, Users } from 'lucide-react';
import { Reveal, TiltCard } from './motion';

const STEPS = [
  { n: '01', icon: UserPlus, title: 'Sign in with your email', text: 'Get a 6-digit code by email and you are in, with 7 free matches. Or practise solo as a guest in one click.' },
  { n: '02', icon: Users, title: 'Get matched', text: 'Choose a difficulty. We pair you and open a room with a problem ready to go.' },
  { n: '03', icon: Code2, title: 'Solve together', text: 'Talk it through, write the code together, run the tests and submit.' },
];

export function Steps() {
  const reduce = !!useReducedMotion();
  return (
    <section id="how-it-works" className="relative scroll-mt-20 border-y border-ink-700/60 bg-ink-900/30">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-24">
        <Reveal className="max-w-2xl">
          <span className="chip border-emerald-400/30 bg-emerald-400/10 text-emerald-200">How it works</span>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-5xl">From sign-in to solved in minutes</h2>
        </Reveal>

        <div className="relative mt-14 grid gap-6 md:grid-cols-3">
          {/* Connector line */}
          <motion.div
            aria-hidden
            className="absolute left-[16%] right-[16%] top-14 hidden h-px origin-left bg-gradient-to-r from-brand-400/0 via-brand-400/70 to-fuchsia-400/0 md:block"
            initial={reduce ? false : { scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, margin: '-120px' }}
            transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
          />
          {STEPS.map((s, i) => (
            <motion.div
              key={s.n}
              initial={reduce ? false : { opacity: 0, rotateY: -35, y: 30 }}
              whileInView={{ opacity: 1, rotateY: 0, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.9, delay: i * 0.15, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformPerspective: 1000 }}
            >
              <TiltCard className="h-full rounded-2xl" max={8}>
                <div className="relative h-full rounded-2xl border border-ink-700 bg-ink-900/90 p-6 [transform-style:preserve-3d]">
                  <div className="flex items-center justify-between">
                    <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-brand-400/30 bg-brand-500/15 text-brand-200 shadow-glow transition-transform duration-300 group-hover:[transform:translateZ(40px)]">
                      <s.icon className="h-6 w-6" />
                    </span>
                    <span className="bg-gradient-to-b from-white/25 to-white/0 bg-clip-text font-mono text-5xl font-bold text-transparent">{s.n}</span>
                  </div>
                  <h3 className="mt-6 text-lg font-semibold text-white">{s.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{s.text}</p>
                </div>
              </TiltCard>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
