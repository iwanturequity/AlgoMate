'use client';
// Landing hero: animated headline and a mouse-tilted 3D scene of a live AlgoMate room.
import Link from 'next/link';
import { useRef, type ReactNode } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { ArrowRight, Check, Code2, Mic, Sparkles, Users } from 'lucide-react';
import { Counter, useFinePointer } from './motion';

const EASE = [0.22, 1, 0.36, 1] as const;
const PLAIN = ['Practice', 'coding', 'interviews'];
const GRADIENT = ['with', 'a', 'real', 'partner'];

/** Stable pseudo-random numbers so server and browser render the same stars. */
function seeded(i: number): number {
  const x = Math.sin(i * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}
const STARS = Array.from({ length: 28 }, (_, i) => ({
  left: `${(seeded(i) * 100).toFixed(2)}%`,
  top: `${(seeded(i + 100) * 70).toFixed(2)}%`,
  size: 1 + Math.round(seeded(i + 200) * 2),
  delay: seeded(i + 300) * 4,
  duration: 2.5 + seeded(i + 400) * 3,
}));

export function Hero({ problemCount }: { problemCount: number }) {
  const sectionRef = useRef<HTMLElement>(null);
  const reduce = !!useReducedMotion();
  const fine = useFinePointer();

  // Pointer position over the hero, from -0.5 to 0.5
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 90, damping: 18, mass: 0.7 });
  const sy = useSpring(my, { stiffness: 90, damping: 18, mass: 0.7 });
  const rotateY = useTransform(sx, [-0.5, 0.5], [-26, 6]);
  const rotateX = useTransform(sy, [-0.5, 0.5], [16, -2]);
  const spotX = useTransform(sx, [-0.5, 0.5], ['20%', '80%']);
  const spotY = useTransform(sy, [-0.5, 0.5], ['10%', '90%']);
  const spotlight = useMotionTemplate`radial-gradient(600px circle at ${spotX} ${spotY}, rgba(99,102,241,0.14), transparent 60%)`;

  // Scroll parallax as the hero leaves the screen
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end start'] });
  const sceneY = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const copyY = useTransform(scrollYProgress, [0, 1], [0, 60]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0.2]);

  return (
    <section
      ref={sectionRef}
      className="relative isolate overflow-hidden"
      onPointerMove={(e) => {
        if (!fine || reduce || !sectionRef.current) return;
        const r = sectionRef.current.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
    >
      <Backdrop reduce={reduce} spotlight={spotlight} />

      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pb-28 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pb-36 lg:pt-24">
        {/* Copy */}
        <motion.div style={reduce ? undefined : { y: copyY, opacity: fade }}>
          <motion.span
            initial={reduce ? false : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="chip gap-1.5 border-brand-400/30 bg-brand-500/10 py-1 text-brand-200"
          >
            <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" /> 7 free matches · no install · works in your browser
          </motion.span>

          <h1 className="mt-6 text-[2.6rem] font-semibold leading-[1.05] tracking-tight text-white [perspective:800px] sm:text-6xl lg:text-7xl">
            {[...PLAIN, ...GRADIENT].map((word, i) => (
              <span key={i} className="inline-block overflow-visible pr-[0.22em]">
                <motion.span
                  className={`inline-block origin-bottom ${i >= PLAIN.length ? 'text-gradient-anim' : ''}`}
                  initial={reduce ? false : { opacity: 0, y: '0.5em', rotateX: -85 }}
                  animate={{ opacity: 1, y: 0, rotateX: 0 }}
                  transition={{ duration: 0.8, delay: 0.1 + i * 0.07, ease: EASE }}
                >
                  {word}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.p
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.65, ease: EASE }}
            className="mt-6 max-w-xl text-lg leading-8 text-slate-400"
          >
            Get matched in seconds, solve DSA problems together in a shared editor, talk over video, and get instant feedback from the judge.
          </motion.p>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.8, ease: EASE }}
            className="mt-9 flex flex-wrap gap-3"
          >
            <motion.div whileHover={reduce ? undefined : { scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }}>
              <Link href="/match" className="btn-primary btn-shine px-6 py-3 text-base">
                Find a partner <ArrowRight className="h-4 w-4" />
              </Link>
            </motion.div>
            <motion.div whileHover={reduce ? undefined : { scale: 1.04, y: -2 }} whileTap={{ scale: 0.97 }}>
              <Link href="/problems" className="btn-secondary px-6 py-3 text-base backdrop-blur">
                <Code2 className="h-4 w-4" /> Practice solo
              </Link>
            </motion.div>
          </motion.div>

          <motion.dl
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 1 }}
            className="mt-10 grid max-w-md grid-cols-3 gap-4"
          >
            {[
              { value: <Counter to={problemCount} />, label: 'problems' },
              { value: <Counter to={5} />, label: 'languages' },
              { value: '1:1', label: 'video + chat' },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-ink-700/80 bg-ink-900/50 px-3 py-2.5 backdrop-blur">
                <dt className="sr-only">{s.label}</dt>
                <dd className="text-xl font-semibold text-white">{s.value}</dd>
                <div className="text-xs text-slate-500">{s.label}</div>
              </div>
            ))}
          </motion.dl>
        </motion.div>

        {/* 3D scene */}
        <motion.div
          style={reduce ? undefined : { y: sceneY }}
          initial={reduce ? false : { opacity: 0, scale: 0.92, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.25, ease: EASE }}
          className="relative"
        >
          <div className="relative mx-auto h-[400px] w-full max-w-[560px] [perspective:1400px] sm:h-[460px]">
            <motion.div
              className="absolute inset-x-4 top-10 h-[310px] sm:inset-x-6 sm:h-[340px] [transform-style:preserve-3d]"
              style={{ rotateX: reduce ? 8 : rotateX, rotateY: reduce ? -12 : rotateY }}
            >
              <Scene reduce={reduce} />
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function Backdrop({ reduce, spotlight }: { reduce: boolean; spotlight: MotionValue<string> }) {
  const loop = (duration: number) => (reduce ? undefined : { duration, repeat: Infinity, repeatType: 'mirror' as const, ease: 'easeInOut' as const });
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_15%,transparent_65%)]" />
      <motion.div
        className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-brand-500/25 blur-[120px] will-change-transform"
        animate={reduce ? undefined : { x: [0, 120, 40], y: [0, 60, 120] }}
        transition={loop(18)}
      />
      <motion.div
        className="absolute -right-32 top-10 h-[460px] w-[460px] rounded-full bg-fuchsia-500/20 blur-[120px] will-change-transform"
        animate={reduce ? undefined : { x: [0, -100, -30], y: [0, 80, -20] }}
        transition={loop(22)}
      />
      <motion.div
        className="absolute bottom-0 left-1/3 h-[380px] w-[380px] rounded-full bg-cyan-400/10 blur-[110px] will-change-transform"
        animate={reduce ? undefined : { x: [0, 80, -60], y: [0, -50, 10] }}
        transition={loop(26)}
      />
      <motion.div className="absolute inset-0" style={{ background: spotlight }} />
      {STARS.map((s, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-white"
          style={{ left: s.left, top: s.top, width: s.size, height: s.size }}
          initial={{ opacity: 0.15 }}
          animate={reduce ? undefined : { opacity: [0.1, 0.8, 0.1] }}
          transition={reduce ? undefined : { duration: s.duration, delay: s.delay, repeat: Infinity }}
        />
      ))}
      {/* Perspective grid floor */}
      <div className="absolute inset-x-0 bottom-0 h-[42%] overflow-hidden [perspective:420px] [mask-image:linear-gradient(to_top,black_10%,transparent_85%)]">
        <div className="grid-floor absolute -inset-x-1/2 bottom-[-60%] h-[200%] origin-bottom [transform:rotateX(72deg)]" />
      </div>
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink-950 to-transparent" />
    </div>
  );
}

/** One element floating at depth z inside the 3D scene, bobbing gently. */
function Layer({
  z,
  className,
  children,
  bob = 8,
  duration = 6,
  delay = 0,
  reduce,
}: {
  z: number;
  className?: string;
  children: ReactNode;
  bob?: number;
  duration?: number;
  delay?: number;
  reduce: boolean;
}) {
  return (
    <motion.div
      className={`absolute ${className ?? ''}`}
      style={{ z }}
      initial={reduce ? false : { opacity: 0, scale: 0.8 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: [0, -bob, 0] }}
      transition={
        reduce
          ? undefined
          : {
              opacity: { duration: 0.6, delay: 0.6 + delay },
              scale: { duration: 0.6, delay: 0.6 + delay, ease: EASE },
              y: { duration, delay: delay + 1, repeat: Infinity, ease: 'easeInOut' },
            }
      }
    >
      {children}
    </motion.div>
  );
}

const CODE: ReactNode[] = [
  <>
    <span className="text-fuchsia-300">class</span> <span className="text-sky-300">Solution</span>:
  </>,
  <>
    {'  '}
    <span className="text-fuchsia-300">def</span> <span className="text-amber-200">twoSum</span>(self, nums, target):
  </>,
  <>{'    '}seen = {'{}'}</>,
  <>
    {'    '}
    <span className="text-fuchsia-300">for</span> i, x <span className="text-fuchsia-300">in</span> <span className="text-sky-300">enumerate</span>(nums):
  </>,
  <>
    {'      '}
    <span className="text-fuchsia-300">if</span> target - x <span className="text-fuchsia-300">in</span> seen:
  </>,
  <>
    {'        '}
    <span className="text-fuchsia-300">return</span> [seen[target - x], i]
  </>,
  <>{'      '}seen[x] = i</>,
];

function Scene({ reduce }: { reduce: boolean }) {
  return (
    <>
      {/* Glow plate behind everything */}
      <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-brand-500/40 via-fuchsia-500/20 to-cyan-400/20 blur-2xl" style={{ transform: 'translateZ(-90px)' }} />

      {/* Editor */}
      <div className="absolute inset-0 overflow-hidden rounded-2xl border border-ink-600/80 bg-ink-900/95 shadow-[0_40px_120px_-30px_rgba(99,102,241,0.55)]">
        <div className="flex items-center gap-2 border-b border-ink-700 px-4 py-2.5">
          <span className="h-3 w-3 rounded-full bg-rose-400/80" />
          <span className="h-3 w-3 rounded-full bg-amber-400/80" />
          <span className="h-3 w-3 rounded-full bg-emerald-400/80" />
          <span className="ml-3 text-xs text-slate-500">two-sum · Python 3</span>
          <span className="ml-auto flex -space-x-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#818cf8] text-[10px] font-semibold text-ink-950 ring-2 ring-ink-900">AK</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#34d399] text-[10px] font-semibold text-ink-950 ring-2 ring-ink-900">PS</span>
          </span>
        </div>
        <div className="px-4 py-3 font-mono text-[12px] leading-6 text-slate-300 sm:text-[13px]">
          {CODE.map((line, i) => (
            <motion.div
              key={i}
              className="flex whitespace-pre"
              initial={reduce ? false : { opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35, delay: 0.8 + i * 0.13 }}
            >
              <span className="mr-4 w-4 select-none text-right text-slate-600">{i + 1}</span>
              <span>
                {line}
                {i === 4 && (
                  <span className="relative ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse bg-[#34d399]">
                    <span className="absolute left-1.5 top-0 whitespace-nowrap rounded bg-[#34d399] px-1 font-sans text-[9px] font-semibold leading-4 text-ink-950">
                      Priya
                    </span>
                  </span>
                )}
              </span>
            </motion.div>
          ))}
        </div>
        <motion.div
          className="absolute inset-x-0 bottom-0 border-t border-ink-700 bg-ink-900 px-4 py-3"
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 1.9, ease: EASE }}
        >
          <div className="flex items-center gap-2 text-sm">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400/15">
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            </span>
            <span className="font-medium text-emerald-300">Accepted</span>
            <span className="text-slate-500">· 15 / 15 tests passed</span>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-ink-700">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300"
              initial={reduce ? false : { width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: 1, delay: 2.1, ease: EASE }}
            />
          </div>
        </motion.div>
      </div>

      {/* Video tiles */}
      <Layer z={90} className="-right-8 -top-8 hidden sm:block" reduce={reduce} delay={0.2} duration={6.5}>
        <VideoTile initials="AK" name="You" color="from-indigo-500 to-violet-700" ring="#818cf8" />
      </Layer>
      <Layer z={150} className="-right-2 -top-12 sm:-right-14 sm:top-20" reduce={reduce} delay={0.4} duration={7} bob={10}>
        <VideoTile initials="PS" name="Priya" color="from-emerald-500 to-teal-700" ring="#34d399" speaking reduce={reduce} />
      </Layer>

      {/* Chat bubble */}
      <Layer z={120} className="-bottom-24 left-0 w-52 sm:-bottom-28 sm:-left-8 sm:w-60" reduce={reduce} delay={0.6} duration={5.5}>
        <div className="rounded-2xl rounded-bl-sm border border-ink-600 bg-ink-850/95 p-3 text-xs shadow-2xl">
          <div className="font-medium text-[#34d399]">Priya</div>
          <div className="mt-1 leading-5 text-slate-300">Hash map makes it O(n). Want to try the edge cases?</div>
          <div className="mt-2 flex gap-1">
            {[0, 1, 2].map((d) => (
              <motion.span
                key={d}
                className="h-1.5 w-1.5 rounded-full bg-slate-500"
                animate={reduce ? undefined : { opacity: [0.3, 1, 0.3], y: [0, -2, 0] }}
                transition={reduce ? undefined : { duration: 1.1, delay: d * 0.18, repeat: Infinity }}
              />
            ))}
          </div>
        </div>
      </Layer>

      {/* Match toast */}
      <Layer z={180} className="-top-10 left-0 sm:-left-10" reduce={reduce} delay={0.1} duration={6} bob={6}>
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-400/30 bg-ink-850/95 px-3 py-2 text-xs shadow-2xl">
          <span className="relative flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-300">
            <Users className="h-4 w-4" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          <div>
            <div className="font-medium text-white">Partner found</div>
            <div className="text-slate-500">Medium · Arrays</div>
          </div>
        </div>
      </Layer>

      {/* Floating glyphs */}
      <Layer z={60} className="-left-10 top-[38%] hidden sm:block" reduce={reduce} delay={0.8} duration={8} bob={12}>
        <Glyph>O(n)</Glyph>
      </Layer>
      <Layer z={210} className="bottom-6 right-6" reduce={reduce} delay={1} duration={7.5} bob={14}>
        <Glyph accent>dp[i]</Glyph>
      </Layer>
      <Layer z={130} className="-top-14 left-1/2" reduce={reduce} delay={0.9} duration={9} bob={10}>
        <Glyph>{'{ }'}</Glyph>
      </Layer>
    </>
  );
}

function VideoTile({
  initials,
  name,
  color,
  ring,
  speaking,
  reduce,
}: {
  initials: string;
  name: string;
  color: string;
  ring: string;
  speaking?: boolean;
  reduce?: boolean;
}) {
  return (
    <div className={`relative h-[72px] w-[116px] overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br ${color} shadow-2xl sm:h-[100px] sm:w-[160px]`}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.18),transparent_60%)]" />
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="relative flex h-9 w-9 items-center justify-center rounded-full text-xs sm:h-11 sm:w-11 sm:text-sm font-semibold text-ink-950" style={{ background: ring }}>
          {speaking && !reduce && (
            <motion.span
              className="absolute inset-0 rounded-full"
              style={{ boxShadow: `0 0 0 3px ${ring}` }}
              animate={{ scale: [1, 1.45], opacity: [0.8, 0] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
            />
          )}
          {initials}
        </span>
      </div>
      <div className="absolute bottom-1.5 left-2 rounded bg-black/40 px-1.5 py-0.5 text-[10px] font-medium text-white">{name}</div>
      <div className="absolute bottom-1.5 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-black/40 text-white">
        <Mic className="h-3 w-3" />
      </div>
    </div>
  );
}

function Glyph({ children, accent }: { children: ReactNode; accent?: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold shadow-xl ${
        accent ? 'border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-200' : 'border-brand-400/40 bg-ink-850/95 text-brand-200'
      }`}
    >
      {children}
    </span>
  );
}
