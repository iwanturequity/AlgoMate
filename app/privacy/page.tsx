import type { Metadata } from 'next';
import { APP_NAME, ContactLine, LEGAL_NAME, LegalPage, Section } from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Privacy policy' };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" intro={`This page explains what ${APP_NAME} (run by ${LEGAL_NAME}) collects, why, and the choices you have.`}>
      <Section title="What we collect">
        <ul className="list-disc space-y-1 pl-5">
          <li>Account details: your display name, and your email address if you create an email account.</li>
          <li>Activity: rooms you join, the shared code, chat messages, and your code submissions and results.</li>
          <li>Subscription details: plan, status and renewal date, and the Razorpay subscription ID. We never see or store your card or UPI details.</li>
          <li>Basic technical data needed to run the site, such as server logs for errors and abuse prevention.</li>
        </ul>
      </Section>
      <Section title="Video and voice">
        <p>
          Video calls connect directly between you and your partner. On some networks the call goes through an encrypted relay server. We do not record or
          store calls.
        </p>
      </Section>
      <Section title="Services we use">
        <ul className="list-disc space-y-1 pl-5">
          <li>Supabase – database, sign-in and real-time messaging.</li>
          <li>Vercel – website hosting.</li>
          <li>Razorpay – payments for Pro.</li>
          <li>ExpressTURN – relay servers for video calls on networks that block direct connections.</li>
          <li>Code runners (paiza.io and Wandbox) – the code you run is sent to them to be compiled and executed. Do not put secrets in your code.</li>
        </ul>
      </Section>
      <Section title="How we use your data">
        <p>
          Only to run {APP_NAME}: to sign you in, pair you with partners, sync the editor and chat, judge your code, show your progress, and manage your
          plan. We do not sell your data or show ads.
        </p>
      </Section>
      <Section title="What your partner sees">
        <p>Your display name, your code edits and cursor, your chat messages, and your video and voice while the call is on.</p>
      </Section>
      <Section title="Your choices">
        <p>
          You can change your display name on your dashboard. To get a copy of your data or delete your account, contact us at <ContactLine />. Guest
          accounts that are not used for a long time may be removed.
        </p>
      </Section>
      <Section title="Changes">
        <p>We may update this policy and will change the date at the top when we do.</p>
      </Section>
    </LegalPage>
  );
}
