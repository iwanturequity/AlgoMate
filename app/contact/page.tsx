import type { Metadata } from 'next';
import { Bug, Mail, Phone } from 'lucide-react';
import { APP_NAME, CONTACT_EMAIL, LEGAL_NAME, LegalPage, Section } from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Contact' };

const REPO = process.env.NEXT_PUBLIC_REPO_URL || 'https://github.com/iwanturequity/AlgoMate';
const ADDRESS = process.env.NEXT_PUBLIC_CONTACT_ADDRESS || '';
const PHONE = process.env.NEXT_PUBLIC_CONTACT_PHONE || '';

export default function ContactPage() {
  return (
    <LegalPage title="Contact us" intro={`Questions about ${APP_NAME}, your account, or a payment? We are happy to help.`}>
      <Section title="Get in touch">
        <div className="grid gap-3 sm:grid-cols-2">
          {CONTACT_EMAIL && (
            <a href={`mailto:${CONTACT_EMAIL}`} className="card flex items-center gap-3 p-4 hover:border-ink-600">
              <Mail className="h-5 w-5 text-brand-300" />
              <span>
                <span className="block font-medium text-slate-200">Email</span>
                <span className="text-slate-400">{CONTACT_EMAIL}</span>
              </span>
            </a>
          )}
          {PHONE && (
            <a href={`tel:${PHONE.replace(/[^\d+]/g, '')}`} className="card flex items-center gap-3 p-4 hover:border-ink-600">
              <Phone className="h-5 w-5 text-brand-300" />
              <span>
                <span className="block font-medium text-slate-200">Phone</span>
                <span className="text-slate-400">{PHONE}</span>
              </span>
            </a>
          )}
          <a href={`${REPO}/issues`} target="_blank" rel="noreferrer" className="card flex items-center gap-3 p-4 hover:border-ink-600">
            <Bug className="h-5 w-5 text-brand-300" />
            <span>
              <span className="block font-medium text-slate-200">Report a bug</span>
              <span className="text-slate-400">Open an issue on GitHub</span>
            </span>
          </a>
        </div>
        <p>For payment questions, include the email of your account and the payment date. We reply within 2 business days.</p>
      </Section>
      {(ADDRESS || LEGAL_NAME !== APP_NAME) && (
        <Section title="Business details">
          <p>
            {APP_NAME} is operated by {LEGAL_NAME}
            {ADDRESS && (
              <>
                <br />
                {ADDRESS}
              </>
            )}
          </p>
        </Section>
      )}
    </LegalPage>
  );
}
