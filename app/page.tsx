import Link from 'next/link';
import { ArrowRight, Code2, Gauge, ListChecks, MessageSquare, MousePointer2, ShieldCheck, Users, Video } from 'lucide-react';
import index from '@/public/problems/index.json';

const PROBLEM_COUNT = (index as unknown[]).length;

const FEATURES = [
  { icon: Users, title: 'Instant matchmaking', text: 'Pick a difficulty and get paired with the next developer who is looking. Or invite a friend with a link.' },
  { icon: MousePointer2, title: 'Shared live editor', text: 'One Monaco editor, two cursors. See each other type in real time, with your own undo history.' },
  { icon: Video, title: 'Built-in video call', text: 'Talk face to face right next to the code. Peer-to-peer, nothing to install.' },
  { icon: MessageSquare, title: 'Room chat', text: 'Share ideas, links and edge cases. Messages are saved with the session.' },
  { icon: Gauge, title: 'Instant judge', text: 'Run examples or your own tests, then submit against hidden tests in Python, C++, Java, JavaScript or TypeScript.' },
  { icon: ListChecks, title: `${PROBLEM_COUNT} curated problems`, text: 'Arrays to graphs to dynamic programming, from easy warm-ups to hard interview classics.' },
];

const STEPS = [
  { n: '01', title: 'Pick a name', text: 'Start as a guest in one click, or create an account to keep your progress everywhere.' },
  { n: '02', title: 'Get matched', text: 'Choose a difficulty. We pair you and open a room with a problem ready to go.' },
  { n: '03', title: 'Solve together', text: 'Talk it through, write the code together, run the tests and submit.' },
];

export default function Home() {
  return (
    <main className="flex-1">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
        <div className="pointer-events-none absolute left-1/2 top-[-200px] h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-brand-500/20 blur-[120px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-16 lg:grid-cols-2 lg:pt-24">
          <div className="animate-fade-up">
            <span className="chip border-brand-400/30 bg-brand-500/10 text-brand-300">Free · no install · works in your browser</span>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Practice coding interviews <span className="bg-gradient-to-r from-brand-300 to-fuchsia-300 bg-clip-text text-transparent">with a real partner</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-400">
              Get matched in seconds, solve DSA problems together in a shared editor, talk over video, and get instant feedback from the judge.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/match" className="btn-primary px-6 py-3 text-base">
                Find a partner <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/problems" className="btn-secondary px-6 py-3 text-base">
                <Code2 className="h-4 w-4" /> Practice solo
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500">
              <span>
                <b className="text-slate-200">{PROBLEM_COUNT}</b> problems
              </span>
              <span>
                <b className="text-slate-200">5</b> languages
              </span>
              <span>
                <b className="text-slate-200">1:1</b> video + chat
              </span>
            </div>
          </div>

          {/* Editor mockup */}
          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="card overflow-hidden shadow-glow">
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
              <pre className="overflow-x-auto px-5 py-4 font-mono text-[13px] leading-6 text-slate-300">
                <code>
                  <span className="text-fuchsia-300">class</span> <span className="text-sky-300">Solution</span>:{'\n'}
                  {'    '}<span className="text-fuchsia-300">def</span> <span className="text-amber-200">twoSum</span>(self, nums, target):{'\n'}
                  {'        '}seen = {'{}'}{'\n'}
                  {'        '}<span className="text-fuchsia-300">for</span> i, x <span className="text-fuchsia-300">in</span> <span className="text-sky-300">enumerate</span>(nums):{'\n'}
                  {'            '}<span className="text-fuchsia-300">if</span> target - x <span className="text-fuchsia-300">in</span> seen:
                  <span className="relative ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 bg-[#34d399]">
                    <span className="absolute -top-4 left-0 whitespace-nowrap rounded bg-[#34d399] px-1 text-[9px] font-semibold leading-4 text-ink-950">Priya</span>
                  </span>
                  {'\n'}
                  {'                '}<span className="text-fuchsia-300">return</span> [seen[target - x], i]{'\n'}
                  {'            '}seen[x] = i
                </code>
              </pre>
              <div className="flex items-center gap-2 border-t border-ink-700 px-5 py-3 text-sm">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span className="font-medium text-emerald-300">Accepted</span>
                <span className="text-slate-500">· 15 / 15 tests passed</span>
              </div>
            </div>
            <div className="absolute -bottom-16 -left-4 hidden w-48 rotate-[-3deg] rounded-xl border border-ink-600 bg-ink-850 p-3 text-xs shadow-2xl sm:block">
              <div className="font-medium text-[#34d399]">Priya</div>
              <div className="mt-1 text-slate-300">Hash map makes it O(n) — want to try the edge cases?</div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-semibold tracking-tight text-white">Everything you need for mock interviews</h2>
          <p className="mt-3 text-slate-400">No more screen-sharing a local IDE. AlgoMate puts the problem, the code, the call and the judge in one tab.</p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-6 transition hover:border-ink-600">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-y border-ink-700/70 bg-ink-900/40">
        <div className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20">
          <h2 className="text-3xl font-semibold tracking-tight text-white">How it works</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="relative">
                <div className="font-mono text-sm text-brand-300">{s.n}</div>
                <h3 className="mt-2 text-lg font-semibold text-white">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 py-20">
        <div className="card relative overflow-hidden px-6 py-12 text-center sm:px-12">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-brand-500/20 via-transparent to-fuchsia-500/10" />
          <h2 className="relative text-3xl font-semibold tracking-tight text-white">Ready for your next mock interview?</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-slate-400">It takes ten seconds to start. No credit card, no download.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/match" className="btn-primary px-6 py-3 text-base">
              Find a partner now <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/problems" className="btn-secondary px-6 py-3 text-base">
              Browse problems
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-ink-700/70">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500">
          <span>© {new Date().getFullYear()} AlgoMate</span>
          <div className="flex gap-5">
            <Link href="/problems" className="hover:text-slate-300">
              Problems
            </Link>
            <Link href="/match" className="hover:text-slate-300">
              Find a partner
            </Link>
            <a href="https://github.com/iwanturequity/AlgoMate" className="hover:text-slate-300" target="_blank" rel="noreferrer">
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}
