import type { Metadata } from 'next';
import Link from 'next/link';
import { APP_NAME, ContactLine, LEGAL_NAME, LegalPage, Section } from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Terms of service' };

const PRICE = Number(process.env.NEXT_PUBLIC_PRO_PRICE_INR || 99);

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of service"
      intro={`These terms explain the rules for using ${APP_NAME}, run by ${LEGAL_NAME}. By using the site you agree to them.`}
    >
      <Section title="1. The service">
        <p>
          {APP_NAME} lets you practise coding problems, get paired with other developers, and solve problems together with a shared editor, chat and a
          video call. Features can change as we improve the site.
        </p>
      </Section>
      <Section title="2. Accounts">
        <p>
          You can use {APP_NAME} as a guest or with an email account. Guest accounts live in one browser and cannot use matchmaking. You are responsible for
          keeping your password safe and for what happens under your account. One person should not create several accounts to get extra free matches.
        </p>
      </Section>
      <Section title="3. Plans and payments">
        <p>
          The free plan includes 7 matchmaking sessions per account, unlimited solo practice and unlimited invite-link rooms. Pro costs ₹{PRICE} per month
          and gives unlimited matchmaking. Pro renews automatically every month through Razorpay until you cancel it from your dashboard. Cancelling stops
          future charges; Pro stays on until the end of the month you paid for. Refunds follow our{' '}
          <Link href="/refunds" className="text-brand-300 hover:underline">
            refund policy
          </Link>
          .
        </p>
      </Section>
      <Section title="4. Behaviour">
        <p>Be respectful to your partners. You must not:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>harass, threaten or abuse other people, or share sexual, hateful or illegal content;</li>
          <li>record or share another person&apos;s video, voice or messages without their consent;</li>
          <li>use the code runner to attack, overload or misuse any system, or to run malicious code;</li>
          <li>try to break, scrape or overload the site, or get around plan limits.</li>
        </ul>
        <p>We may suspend accounts that break these rules, without a refund for the current period.</p>
      </Section>
      <Section title="5. Your content">
        <p>
          Code, messages and other content you create stay yours. You give us permission to store and show them as needed to run the service (for example,
          to show your shared code to your partner and to keep your submission history).
        </p>
      </Section>
      <Section title="6. No guarantees">
        <p>
          The service is provided &quot;as is&quot;. We work to keep it running, but we cannot promise that it is always available, error-free, or that a
          partner will be available at any time. Video quality depends on your network.
        </p>
      </Section>
      <Section title="7. Limitation of liability">
        <p>
          To the extent the law allows, {LEGAL_NAME} is not liable for indirect or consequential losses, and our total liability for any claim is limited
          to the amount you paid us in the 3 months before the claim.
        </p>
      </Section>
      <Section title="8. Changes and contact">
        <p>
          We may update these terms. If a change is important, we will show a notice on the site. These terms are governed by the laws of India. Questions:{' '}
          <ContactLine />.
        </p>
      </Section>
    </LegalPage>
  );
}
