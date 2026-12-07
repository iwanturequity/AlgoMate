import type { Metadata } from 'next';
import Link from 'next/link';
import { Crown, Sparkles } from 'lucide-react';
import { FeatureList, FreeCta, ProCta } from '@/components/Billing';
import { SiteFooter } from '@/components/SiteFooter';

const PRICE = Number(process.env.NEXT_PUBLIC_PRO_PRICE_INR || 99);

export const metadata: Metadata = {
  title: 'Pricing',
  description: `Start free with 7 matches. AlgoMate Pro is ₹${PRICE}/month for unlimited matchmaking.`,
};

const FREE = ['7 matchmaking sessions', 'Unlimited solo practice with the judge', 'Invite friends with a link (unlimited)', 'Video call, chat and shared editor'];
const PRO = ['Everything in Free', 'Unlimited matchmaking', 'Renews monthly, no long-term commitment', 'Cancel any time from your dashboard'];

const FAQ = [
  {
    q: 'What counts as a match?',
    a: 'Each time matchmaking pairs you with a new partner and opens a room, that uses one match. Rooms you open with an invite link never count.',
  },
  {
    q: 'Can I use AlgoMate as a guest?',
    a: 'Yes. Guests can practise all problems solo and invite friends with a link. Matchmaking needs a free account, so add an email to get your 7 free matches. Your guest progress stays.',
  },
  {
    q: 'How do payments work?',
    a: `Pro is ₹${PRICE} per month, charged by Razorpay (UPI, cards and more). It renews every month until you cancel.`,
  },
  {
    q: 'How do I cancel?',
    a: 'Open your dashboard and press "Cancel renewal". You keep Pro until the end of the month you paid for, and you will not be charged again.',
  },
];

export default function PricingPage() {
  return (
    <main className="flex flex-1 flex-col">
      <section className="relative overflow-hidden">
        <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
        <div className="relative mx-auto max-w-5xl px-4 pb-16 pt-14 text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">Simple pricing</h1>
          <p className="mx-auto mt-4 max-w-xl text-slate-400">Practise for free. Upgrade only when you want unlimited partners.</p>

          <div className="mx-auto mt-12 grid max-w-4xl gap-5 text-left md:grid-cols-2">
            <div className="card flex flex-col p-6 sm:p-8">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-300">
                <Sparkles className="h-4 w-4 text-brand-300" /> Free
              </div>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-4xl font-semibold text-white">₹0</span>
                <span className="text-sm text-slate-500">forever</span>
              </div>
              <p className="mt-2 text-sm text-slate-400">For trying AlgoMate and practising on your own.</p>
              <div className="mt-6 flex-1">
                <FeatureList items={FREE} />
              </div>
              <div className="mt-8">
                <FreeCta />
              </div>
            </div>

            <div className="card relative flex flex-col overflow-hidden border-brand-400/40 p-6 shadow-glow sm:p-8">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-brand-500/15 via-transparent to-fuchsia-500/10" />
              <div className="relative flex items-center gap-2 text-sm font-medium text-amber-200">
                <Crown className="h-4 w-4" /> Pro
              </div>
              <div className="relative mt-4 flex items-baseline gap-1">
                <span className="text-4xl font-semibold text-white">₹{PRICE}</span>
                <span className="text-sm text-slate-400">/ month</span>
              </div>
              <p className="relative mt-2 text-sm text-slate-400">For regular mock interviews with new partners.</p>
              <div className="relative mt-6 flex-1">
                <FeatureList items={PRO} />
              </div>
              <div className="relative mt-8">
                <ProCta />
              </div>
            </div>
          </div>
          <p className="mt-6 text-xs text-slate-500">
            Prices in Indian rupees. Payments are processed by Razorpay. See the{' '}
            <Link href="/refunds" className="hover:text-slate-300 underline">
              refund and cancellation policy
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-3xl px-4 pb-20">
        <h2 className="text-2xl font-semibold text-white">Questions</h2>
        <div className="mt-6 divide-y divide-ink-700/70 rounded-2xl border border-ink-700/70">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-5 py-4">
              <summary className="cursor-pointer list-none font-medium text-slate-200 marker:hidden">
                <span className="mr-2 inline-block text-brand-300 transition group-open:rotate-90">›</span>
                {f.q}
              </summary>
              <p className="mt-2 pl-5 text-sm leading-6 text-slate-400">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
