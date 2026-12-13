import type { Metadata } from "next";

import { LegalDocument } from "@/components/site/legal-document";
import { fetchLegalContent } from "@/lib/legal";

const sections = [
  {
    heading: "Information we collect",
    body: [
      "We collect information you give us directly, such as your name, mobile number, email address, centre details, address and documents you submit as part of a service application.",
      "We also record service-related information such as application codes, application status history, service charges, commission and wallet transactions. Technical information such as device type, browser and pages visited may be collected to improve the platform and keep it secure.",
    ],
  },
  {
    heading: "How we use your information",
    body: [
      "To verify partner and field agent registrations and activate your profile on the platform.",
      "To process service applications, share them with the relevant service centre, and keep the customer and partner informed about status.",
      "To calculate and credit service charges, commission and payouts to your wallet, and to maintain transaction records.",
      "To communicate about your account, updates to the platform and relevant service information.",
      "To detect and prevent fraud, misuse of the platform and violations of our terms.",
    ],
  },
  {
    heading: "Who we share information with",
    body: [
      "We share only what is needed to complete a service — for example, the customer details and documents required by the service centre fulfilling an application.",
      "We may share information with service providers who support hosting, payments, communication and analytics, under obligations to keep the data secure.",
      "We may disclose information where required by law, a competent authority or to protect the rights and safety of SetuServe, partners or customers.",
    ],
  },
  {
    heading: "Data security and retention",
    body: [
      "We use access controls, encryption in transit and routine safeguards to protect data held on the platform. No system can be guaranteed completely secure.",
      "We retain records for as long as needed to operate the services, meet legal and regulatory obligations, resolve disputes and maintain auditable transaction histories.",
    ],
  },
  {
    heading: "Your choices and rights",
    body: [
      "You may request access to, correction of, or deletion of your personal information, subject to the records we must retain for legal and accounting purposes.",
      "You can withdraw consent for marketing communication at any time, and may opt out of non-essential cookies through your browser settings.",
    ],
  },
  {
    heading: "Children",
    body: [
      "SetuServe is not intended for use by children under 18. We do not knowingly collect information from children, and if we learn that we have, we will delete it.",
    ],
  },
  {
    heading: "Changes to this policy",
    body: [
      "We may update this policy as the platform evolves. Material changes will be communicated through the platform or to registered partners and customers.",
    ],
  },
  {
    heading: "Contact",
    body: [
      "For any privacy question or request, contact us through the contact page and select a relevant topic. We will respond to verifiable requests in a reasonable timeframe.",
    ],
  },
];

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const content = await fetchLegalContent("privacy-policy");

  return {
    title: content?.title ?? "Privacy Policy",
    description: content?.excerpt ?? "How SetuServe collects, uses, shares and protects personal information.",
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
      slug="privacy-policy"
      locale={locale}
      basePath="/privacy-policy"
      fallbackTitle="Privacy Policy"
      fallbackDescription="How SetuServe collects, uses, shares and protects personal information."
      fallbackSections={sections}
    />
  );
}
