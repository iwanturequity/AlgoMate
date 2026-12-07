import type { Metadata } from 'next';
import { APP_NAME, ContactLine, LegalPage, Section } from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Shipping and delivery policy' };

const PRICE = Number(process.env.NEXT_PUBLIC_PRO_PRICE_INR || 99);

export default function ShippingPage() {
  return (
    <LegalPage title="Shipping and delivery policy" intro={`${APP_NAME} is an online service. Nothing is shipped to you.`}>
      <Section title="What you get">
        <p>
          {APP_NAME} Pro (₹{PRICE} per month) is a digital subscription. It unlocks unlimited partner matches on this website for your signed-in
          account. There are no physical goods, so no shipping charges apply.
        </p>
      </Section>
      <Section title="When it is delivered">
        <p>
          Pro turns on for your account as soon as Razorpay confirms the payment, usually within a few minutes. You will see &quot;AlgoMate Pro&quot; on
          your dashboard and unlimited matches on the Find a partner page.
        </p>
        <p>Each monthly renewal is applied to your account the same way, with nothing for you to do.</p>
      </Section>
      <Section title="If Pro does not turn on">
        <p>
          If your payment went through but Pro is not active within 24 hours, contact us at <ContactLine /> with the email of your account and the
          payment date. We will turn it on or refund you in full, as described in our refund policy.
        </p>
      </Section>
    </LegalPage>
  );
}
