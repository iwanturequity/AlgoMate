import type { Metadata } from 'next';
import { APP_NAME, ContactLine, LegalPage, Section } from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Refund and cancellation policy' };

const PRICE = Number(process.env.NEXT_PUBLIC_PRO_PRICE_INR || 99);

export default function RefundsPage() {
  return (
    <LegalPage title="Refund and cancellation policy" intro={`How cancelling and refunds work for ${APP_NAME} Pro (₹${PRICE} per month).`}>
      <Section title="Cancelling">
        <p>
          You can cancel Pro at any time from your dashboard with &quot;Cancel renewal&quot;. You will not be charged again, and Pro stays on until the end of
          the month you already paid for. After that your account moves back to the free plan; your progress is kept.
        </p>
      </Section>
      <Section title="Refunds">
        <p>Because you can cancel any time and keep Pro until the period ends, we do not give refunds for partly used months.</p>
        <p>We do refund you in full if:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>you were charged twice for the same month, or charged after you cancelled;</li>
          <li>you paid but Pro did not turn on, and we could not fix it.</li>
        </ul>
        <p>
          Contact us within 7 days of the charge at <ContactLine /> with the email of your account and the payment date. Approved refunds go back to the
          original payment method, usually within 5–7 business days, depending on your bank.
        </p>
      </Section>
      <Section title="Failed renewals">
        <p>If a monthly payment fails, Razorpay may retry it. If it keeps failing, Pro ends and your account moves back to the free plan.</p>
      </Section>
    </LegalPage>
  );
}
