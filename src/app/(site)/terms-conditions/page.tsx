import type { Metadata } from "next";

import { LegalDocument } from "@/components/site/legal-document";
import { fetchLegalContent } from "@/lib/legal";

const sections = [
  {
    heading: "Acceptance of terms",
    body: [
      "By accessing or using the SetuServe website, platform or services, you agree to these Terms & Conditions and our Privacy Policy, Refund Policy and Disclaimer.",
      "If you are accepting these terms on behalf of a business, you confirm you are authorised to bind that business.",
    ],
  },
  {
    heading: "Platform role",
    body: [
      "SetuServe is a service platform that connects customers with service centres. We facilitate application submission, status tracking, service charge collection and commission settlement.",
      "We are not a lender, NBFC or banking intermediary, and we do not provide credit decisions, underwriting or financial advice. Any loan or credit-linked service is delivered by the relevant third-party provider under its own terms.",
    ],
  },
  {
    heading: "Partner obligations",
    body: [
      "Partners must provide accurate registration details, maintain the validity of documents submitted, and complete services honestly and to the standard of the relevant service.",
      "Partners are responsible for the services they deliver, the accuracy of information they record, and correct handling of customer documents and personal information.",
      "Partners must not collect customer fees beyond the published service charge, misstate eligibility or outcomes, or share customer data with third parties.",
    ],
  },
  {
    heading: "Customer obligations",
    body: [
      "Customers must provide accurate and complete information, submit genuine documents, and respond to requests from the service centre while an application is in progress.",
      "Customers are responsible for the accuracy of the mobile number and application code they provide, as these are used for status updates and verification.",
    ],
  },
  {
    heading: "Fees, commission and payouts",
    body: [
      "Service charges, commission rates and payout timelines are displayed in your partner dashboard and may vary by service, product, state and partner agreement.",
      "Commission is generated on the terms recorded when the service is delivered and is subject to the applicable approval process before it is paid out to your wallet.",
      "Platform fees, reversals and any deduction required by law, by a service provider or by a chargeback will be reflected in your wallet statement.",
    ],
  },
  {
    heading: "Suspension and termination",
    body: [
      "We may suspend or terminate a partner or field agent account for fraudulent activity, misrepresentation, breach of these terms, repeated service failures or conduct that harms the platform, its users or public interest.",
      "Applications already in progress will be handled according to their status, and any amount genuinely owed will be settled in line with the payout process.",
    ],
  },
  {
    heading: "Intellectual property",
    body: [
      "The SetuServe name, logo, platform design, service catalogue and software are owned by ScoreCare Solutions OPC Private Limited. Partners may use our marks only as needed to deliver services and promote their registered centre.",
    ],
  },
  {
    heading: "Limitation of liability",
    body: [
      "To the extent permitted by law, we are not liable for indirect or consequential losses arising from third-party services, network issues beyond our reasonable control, or decisions made by third-party providers.",
      "Nothing in these terms excludes liability that cannot lawfully be excluded, including for fraud or wilful misconduct.",
    ],
  },
  {
    heading: "Governing law and disputes",
    body: [
      "These terms are governed by the laws of India. Courts at the registered place of business of ScoreCare Solutions OPC Private Limited will have jurisdiction over disputes.",
      "We encourage you to raise concerns through the support channels first so they can be resolved quickly.",
    ],
  },
  {
    heading: "Contact",
    body: [
      "Questions about these terms can be raised through the contact page. We will respond in a reasonable timeframe.",
    ],
  },
];

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const content = await fetchLegalContent("terms-and-conditions");

  return {
    title: content?.title ?? "Terms & Conditions",
    description: content?.excerpt ?? "The terms that govern use of the SetuServe platform by customers, partners and field agents.",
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
      slug="terms-and-conditions"
      locale={locale}
      basePath="/terms-conditions"
      fallbackTitle="Terms & Conditions"
      fallbackDescription="The terms that govern use of the SetuServe platform by customers, partners and field agents."
      fallbackSections={sections}
    />
  );
}
