import type { Metadata } from "next";

import { LegalDocument } from "@/components/site/legal-document";
import { fetchLegalContent } from "@/lib/legal";

const sections = [
  {
    heading: "Scope",
    body: [
      "This policy applies to money paid or credited through the SetuServe platform, including service charges paid by customers, partner commission, and partner wallet payouts.",
    ],
  },
  {
    heading: "Customer service charges",
    body: [
      "If a service is not delivered as described, or is delivered incorrectly, raise a request with the service centre within 7 days of the application being marked complete.",
      "Where the service has not been delivered, the service charge will be reversed to the original payment method. Where the service has been delivered but a portion is incomplete, the platform may adjust the service charge proportionally.",
      "Refunds are processed to the original payment method. Banking or payment gateway timelines may add a few working days beyond the time we initiate the refund.",
    ],
  },
  {
    heading: "Partner commission reversals",
    body: [
      "Commission is credited based on the terms recorded at the time of delivery. If a service is cancelled, reversed, charged back, or found to have been delivered incorrectly, the related commission may be debited from the partner wallet.",
      "Where the partner wallet balance is insufficient to absorb a reversal, the outstanding amount may be recovered from future payouts in accordance with the partner agreement.",
    ],
  },
  {
    heading: "Wallet recharges and payouts",
    body: [
      "Wallet recharges are credited to the partner wallet and are used to settle service charges. Unused wallet balance can be withdrawn through the payout process, subject to the minimum payout threshold and verification requirements.",
      "Payout requests that are approved are processed to the partner's registered bank account. Payout requests that are cancelled before processing are returned to the wallet balance.",
      "Once a payout has been transferred to the bank account, it becomes a matter between the partner and their bank. SetuServe does not charge a refund fee on payouts that have been transferred.",
    ],
  },
  {
    heading: "Failed transactions",
    body: [
      "If a transaction fails or is debited without the corresponding service being initiated, the amount is returned to the wallet automatically. If it is not returned within 7 working days, contact us with the transaction reference and we will investigate.",
    ],
  },
  {
    heading: "Non-refundable cases",
    body: [
      "Amounts already credited as commission for services that were delivered and completed, and any amount spent on services that the customer has consumed, are not refundable.",
      "Repeated cancellations after a service is initiated may affect future partner eligibility, as per our Terms & Conditions.",
    ],
  },
  {
    heading: "How to request a refund",
    body: [
      "Contact us through the contact page or support channel with the application code, the transaction reference and the reason for the request.",
      "Approved refunds are initiated within 10 working days of verification. Any deduction required by a third-party provider or by law will be communicated before processing.",
    ],
  },
];

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const content = await fetchLegalContent("refund-cancellation-policy");

  return {
    title: content?.title ?? "Refund Policy",
    description: content?.excerpt ?? "How refunds and reversals are handled for service charges, commission and wallet balances.",
  };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ locale?: string }>;
}) {
  const { locale } = await searchParams;

  return (
    <LegalDocument
      slug="refund-cancellation-policy"
      locale={locale}
      basePath="/refund-policy"
      fallbackTitle="Refund Policy"
      fallbackDescription="How refunds and reversals are handled for service charges, commission and wallet balances."
      fallbackSections={sections}
    />
  );
}
