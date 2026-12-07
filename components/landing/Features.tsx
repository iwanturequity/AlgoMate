'use client';
// Feature grid with 3D tilt cards; the icon and title float above the card surface.
import { Gauge, ListChecks, MessageSquare, MousePointer2, Users, Video, type LucideIcon } from 'lucide-react';
import { Reveal, TiltCard } from './motion';

interface Feature {
  icon: LucideIcon;
  title: string;
  text: string;
  tint: string;
}

export function Features({ problemCount }: { problemCount: number }) {
  const features: Feature[] = [
    {
      icon: Users,
      title: 'Instant matchmaking',
      text: 'Pick a difficulty and get paired with the next developer who is looking. Your first 7 matches are free. Or invite a friend with a link.',
      tint: 'from-indigo-500/30 to-violet-500/10 text-indigo-200',
    },
    {
      icon: MousePointer2,
      title: 'Shared live editor',
      text: 'One Monaco editor, two cursors. See each other type in real time, with your own undo history.',
      tint: 'from-sky-500/30 to-cyan-500/10 text-sky-200',
    },
    {
      icon: Video,
      title: 'Built-in video call',
      text: 'Talk face to face right next to the code. Peer-to-peer, nothing to install.',
      tint: 'from-fuchsia-500/30 to-pink-500/10 text-fuchsia-200',
    },
    {
      icon: MessageSquare,
      title: 'Room chat',
      text: 'Share ideas, links and edge cases. Messages are saved with the session.',
      tint: 'from-emerald-500/30 to-teal-500/10 text-emerald-200',
    },
    {
      icon: Gauge,
      title: 'Instant judge',
      text: 'Run examples or your own tests, then submit against hidden tests in Python, C++, Java, JavaScript or TypeScript.',
      tint: 'from-amber-500/30 to-orange-500/10 text-amber-200',
    },
    {
      icon: ListChecks,
      title: `${problemCount} curated problems`,
      text: 'Arrays to graphs to dynamic programming, from easy warm-ups to hard interview classics.',
      tint: 'from-rose-500/30 to-red-500/10 text-rose-200',
    },
  ];

  return (
    <section id="features" className="relative mx-auto max-w-7xl scroll-mt-20 px-4 py-24">
      <Reveal className="max-w-2xl">
        <span className="chip border-brand-400/30 bg-brand-500/10 text-brand-200">Features</span>
        <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-5xl">Everything you need for mock interviews</h2>
        <p className="mt-4 text-slate-400">Built for two people solving one problem: fast to start, smooth while you code, honest about the result.</p>
      </Reveal>
      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(({ icon: Icon, title, text, tint }, i) => (
          <Reveal key={title} delay={(i % 3) * 0.08}>
            <TiltCard className="h-full rounded-2xl">
              <div className="relative h-full rounded-2xl border border-ink-700 bg-ink-900/80 p-6 transition-colors duration-300 [transform-style:preserve-3d] group-hover:border-brand-400/40">
                <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                  <div className={`absolute -right-12 -top-12 h-40 w-40 rounded-full bg-gradient-to-br ${tint} opacity-80 blur-2xl transition-opacity duration-300 group-hover:opacity-100`} />
                </div>
                <div className="relative [transform-style:preserve-3d]">
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br ${tint} shadow-lg transition-transform duration-300 [transform:translateZ(0)] group-hover:[transform:translateZ(50px)]`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold text-white transition-transform duration-300 group-hover:[transform:translateZ(30px)]">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{text}</p>
                </div>
              </div>
            </TiltCard>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
