import type { ReactNode } from 'react';
import { SiteFooter } from './SiteFooter';

export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'AlgoMate';
export const LEGAL_NAME = process.env.NEXT_PUBLIC_LEGAL_NAME || APP_NAME;
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || '';
export const POLICY_UPDATED = '7 December 2026';

export function LegalPage({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col">
      <article className="mx-auto w-full max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-semibold tracking-tight text-white">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: {POLICY_UPDATED}</p>
        {intro && <p className="mt-6 text-slate-300">{intro}</p>}
        <div className="legal mt-8 space-y-8 text-sm leading-7 text-slate-400">{children}</div>
      </article>
      <SiteFooter />
    </main>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold text-slate-100">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export function ContactLine() {
  return CONTACT_EMAIL ? (
    <a className="text-brand-300 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
      {CONTACT_EMAIL}
    </a>
  ) : (
    <a className="text-brand-300 hover:underline" href="/contact">
      our contact page
    </a>
  );
}
