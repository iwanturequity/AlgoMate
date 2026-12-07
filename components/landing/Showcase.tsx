'use client';
// A full room mockup that tilts up from a 3D angle to flat as it scrolls into view.
import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { Gauge, MessageSquare, MousePointer2, Play, Send, Video } from 'lucide-react';
import { Reveal } from './motion';

export function Showcase() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = !!useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] });
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 });
  const rotateX = useTransform(p, [0, 1], [38, 0]);
  const scale = useTransform(p, [0, 1], [0.82, 1]);
  const y = useTransform(p, [0, 1], [80, 0]);
  const glow = useTransform(p, [0, 1], [0.2, 1]);

  return (
    <section className="relative mx-auto max-w-7xl px-4 pb-10 pt-6">
      <Reveal className="mx-auto max-w-2xl text-center">
        <span className="chip border-fuchsia-400/30 bg-fuchsia-500/10 text-fuchsia-200">One tab. Everything in it.</span>
        <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-5xl">The problem, the code, the call and the judge</h2>
        <p className="mt-4 text-slate-400">No more screen-sharing a local IDE. Every match opens a room like this, ready to go.</p>
      </Reveal>

      <div ref={ref} className="relative mt-14 [perspective:1600px]">
        <motion.div
          aria-hidden
          className="absolute inset-x-[10%] -bottom-10 top-10 rounded-[40px] bg-gradient-to-r from-brand-500/40 via-fuchsia-500/30 to-cyan-400/30 blur-[90px]"
          style={reduce ? undefined : { opacity: glow }}
        />
        <motion.div
          className="relative origin-bottom overflow-hidden rounded-2xl border border-ink-600/80 bg-ink-900 shadow-[0_50px_140px_-40px_rgba(99,102,241,0.6)]"
          style={reduce ? undefined : { rotateX, scale, y }}
        >
          {/* Window bar */}
          <div className="flex items-center gap-2 border-b border-ink-700 bg-ink-850 px-4 py-2.5">
            <span className="h-3 w-3 rounded-full bg-rose-400/80" />
            <span className="h-3 w-3 rounded-full bg-amber-400/80" />
            <span className="h-3 w-3 rounded-full bg-emerald-400/80" />
            <span className="mx-auto hidden rounded-md bg-ink-800 px-3 py-0.5 text-xs text-slate-500 sm:block">algo-mate.vercel.app/room</span>
          </div>

          <div className="grid min-h-[380px] grid-cols-1 md:grid-cols-12">
            {/* Problem */}
            <div className="hidden border-r border-ink-700 p-5 md:col-span-3 md:block">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">Two Sum</span>
                <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">Easy</span>
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-400">
                Given an array of integers <code className="rounded bg-ink-800 px-1 text-slate-200">nums</code> and an integer{' '}
                <code className="rounded bg-ink-800 px-1 text-slate-200">target</code>, return the indices of the two numbers that add up to target.
              </p>
              <div className="mt-4 rounded-lg border border-ink-700 bg-ink-850 p-3 font-mono text-[11px] leading-5 text-slate-400">
                <div>
                  <span className="text-slate-500">Input:</span> nums = [2,7,11,15], target = 9
                </div>
                <div>
                  <span className="text-slate-500">Output:</span> [0,1]
                </div>
              </div>
              <div className="mt-4 space-y-2">
                {[92, 80, 86, 60].map((w, i) => (
                  <div key={i} className="h-2 rounded-full bg-ink-700/80" style={{ width: `${w}%` }} />
                ))}
              </div>
            </div>

            {/* Editor */}
            <div className="relative flex flex-col border-r border-ink-700 md:col-span-6">
              <div className="flex items-center gap-2 border-b border-ink-700 px-4 py-2 text-xs text-slate-500">
                <MousePointer2 className="h-3.5 w-3.5 text-brand-300" /> Shared editor
                <span className="ml-auto rounded bg-ink-800 px-2 py-0.5">Python 3</span>
              </div>
              <pre className="flex-1 overflow-hidden px-4 py-3 font-mono text-[12px] leading-6 text-slate-300">
                <code>
                  <span className="text-fuchsia-300">def</span> <span className="text-amber-200">twoSum</span>(nums, target):{'\n'}
                  {'    '}seen = {'{}'}
                  {'\n'}
                  {'    '}<span className="text-fuchsia-300">for</span> i, x <span className="text-fuchsia-300">in</span>{' '}
                  <span className="text-sky-300">enumerate</span>(nums):{'\n'}
                  {'        '}need = target - x{'\n'}
                  {'        '}<span className="text-fuchsia-300">if</span> need <span className="text-fuchsia-300">in</span> seen:
                  <span className="relative ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 bg-[#818cf8]">
                    <span className="absolute left-1.5 top-0 whitespace-nowrap rounded bg-[#818cf8] px-1 font-sans text-[9px] font-semibold leading-4 text-ink-950">You</span>
                  </span>
                  {'\n'}
                  {'            '}<span className="text-fuchsia-300">return</span> [seen[need], i]{'\n'}
                  {'        '}seen[x] = i
                  <span className="relative ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 bg-[#34d399]">
                    <span className="absolute left-1.5 top-0 whitespace-nowrap rounded bg-[#34d399] px-1 font-sans text-[9px] font-semibold leading-4 text-ink-950">Priya</span>
                  </span>
                </code>
              </pre>
              <div className="flex items-center gap-2 border-t border-ink-700 px-4 py-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-ink-600 bg-ink-800 px-2.5 py-1 text-xs text-slate-200">
                  <Play className="h-3 w-3" /> Run
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-2.5 py-1 text-xs font-medium text-ink-950">
                  <Gauge className="h-3 w-3" /> Submit
                </span>
                <span className="ml-auto text-xs font-medium text-emerald-300">Accepted · 15 / 15</span>
              </div>
            </div>

            {/* Video + chat */}
            <div className="hidden flex-col md:col-span-3 md:flex">
              <div className="flex items-center gap-2 border-b border-ink-700 px-4 py-2 text-xs text-slate-500">
                <Video className="h-3.5 w-3.5 text-brand-300" /> Video call
              </div>
              <div className="grid grid-cols-2 gap-2 p-3">
                <div className="flex aspect-video items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500/60 to-violet-600/50 text-xs font-semibold text-white">
                  You
                </div>
                <div className="flex aspect-video items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500/50 to-teal-600/50 text-xs font-semibold text-white">
                  Priya
                </div>
              </div>
              <div className="flex items-center gap-2 border-y border-ink-700 px-4 py-2 text-xs text-slate-500">
                <MessageSquare className="h-3.5 w-3.5 text-brand-300" /> Chat
              </div>
              <div className="flex-1 space-y-2 p-3 text-[11px]">
                <div className="max-w-[90%] rounded-lg rounded-tl-sm bg-ink-800 px-2.5 py-1.5 text-slate-300">
                  <b className="text-[#34d399]">Priya</b> What if the same number appears twice?
                </div>
                <div className="ml-auto max-w-[90%] rounded-lg rounded-tr-sm bg-brand-500/20 px-2.5 py-1.5 text-slate-200">
                  We store the index after the check, so it still works.
                </div>
              </div>
              <div className="m-3 flex items-center gap-2 rounded-lg border border-ink-700 bg-ink-850 px-2.5 py-1.5 text-[11px] text-slate-500">
                Message… <Send className="ml-auto h-3 w-3" />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
