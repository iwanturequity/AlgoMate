'use client';
// Free vs Pro teaser on the landing page.
import Link from 'next/link';
import { Check, Crown, Sparkles } from 'lucide-react';
import { FREE_MATCHES, PRO_PRICE_INR } from '@/lib/billing';
import { PRO_FEATURES } from '@/components/Billing';
import { Reveal, TiltCard } from './motion';

const FREE_FEATURES = [`${FREE_MATCHES} matches with a partner`, 'Solo practice on every problem', 'Video, chat and shared editor', 'Invite a friend with a link'];

export function Plans() {
  return (
    <section className="relative mx-auto max-w-5xl px-4 py-24">
      <Reveal className="mx-auto max-w-2xl text-center">
        <span className="chip border-amber-400/30 bg-amber-400/10 text-amber-200">Plans</span>
        <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-5xl">Start free. Go Pro when you are hooked.</h2>
        <p className="mt-4 text-slate-400">No card needed to start.</p>
      </Reveal>
      <div className="mt-12 grid gap-6 md:grid-cols-2">
        <Reveal>
          <TiltCard className="h-full rounded-2xl" max={6}>
            <div className="flex h-full flex-col rounded-2xl border border-ink-700 bg-ink-900/85 p-7">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-300">
                <Sparkles className="h-4 w-4 text-brand-300" /> Free
              </div>
              <div className="mt-3 text-4xl font-semibold text-white">
                ₹0<span className="text-base font-normal text-slate-500"> / month</span>
              </div>
              <ul className="mt-6 flex-1 space-y-3 text-sm text-slate-300">
                {FREE_FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> {f}
                  </li>
                ))}
              </ul>
              <Link href="/login?next=/match" className="btn-secondary mt-7 w-full py-2.5">
                Create a free account
              </Link>
            </div>
          </TiltCard>
        </Reveal>
        <Reveal delay={0.1}>
          <TiltCard className="h-full rounded-2xl" max={6}>
            <div className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-brand-400/40 bg-gradient-to-b from-brand-500/15 to-ink-900/90 p-7 shadow-glow">
              <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-fuchsia-500/25 blur-3xl" />
              <div className="relative flex items-center gap-2 text-sm font-medium text-brand-200">
                <Crown className="h-4 w-4 text-amber-300" /> Pro
              </div>
              <div className="relative mt-3 text-4xl font-semibold text-white">
                ₹{PRO_PRICE_INR}
                <span className="text-base font-normal text-slate-400"> / month</span>
              </div>
              <ul className="relative mt-6 flex-1 space-y-3 text-sm text-slate-200">
                {PRO_FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" /> {f}
                  </li>
                ))}
              </ul>
              <Link href="/pricing" className="btn-primary btn-shine relative mt-7 w-full py-2.5">
                See Pro
              </Link>
            </div>
          </TiltCard>
        </Reveal>
      </div>
    </section>
  );
}
