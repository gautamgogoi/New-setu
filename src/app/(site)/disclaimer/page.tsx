import type { Metadata } from "next";

import { LegalDocument } from "@/components/site/legal-document";
import { fetchLegalContent } from "@/lib/legal";

const sections = [
  {
    heading: "Nature of the platform",
    body: [
      "SetuServe is a service platform that connects customers with service centres, banking points, digital seva kendras, cyber cafes, loan agents and consultants. We facilitate the submission, tracking and settlement of service requests.",
      "SetuServe is not a lender, NBFC, banking correspondent or financial adviser, and we do not arrange or underwrite credit ourselves.",
    ],
  },
  {
    heading: "No credit guarantees",
    body: [
      "We do not guarantee credit-score improvements, loan approvals, or the grant of any financial product. Credit decisions, eligibility and terms are made solely by the relevant third-party lender or service provider under its own criteria.",
      "Nothing on this website is a promise of approval, an offer of credit, or financial advice. Any indicative figures are subject to the service provider's own terms and may change.",
    ],
  },
  {
    heading: "Third-party services",
    body: [
      "Services listed on the platform are delivered by registered partners and third-party providers. Their availability, timelines, documents required and charges are determined by the provider and may change without notice.",
      "We verify partner identity and registration details but do not warrant the outcome, quality or continuity of any third-party service.",
    ],
  },
  {
    heading: "Information accuracy",
    body: [
      "We work to keep service descriptions, prices, eligibility and status information accurate, but details are provided without warranty and may change. Always confirm the current price with your service centre before proceeding.",
      "Status timelines reflect information recorded on the platform at the time of update and may lag behind events happening offline at a service centre.",
    ],
  },
  {
    heading: "Availability",
    body: [
      "We aim to keep the platform available at all times but do not guarantee uninterrupted access. Maintenance, network issues and third-party dependencies may cause downtime.",
    ],
  },
  {
    heading: "Limitation of liability",
    body: [
      "To the extent permitted by law, SetuServe and its partners are not liable for indirect or consequential losses arising from use of the platform or reliance on information published here. Nothing here excludes liability that cannot lawfully be excluded.",
    ],
  },
  {
    heading: "External links",
    body: [
      "We may link to third-party websites for convenience. We do not control them and are not responsible for their content, accuracy or practices.",
    ],
  },
  {
    heading: "Contact",
    body: [
      "If anything on the platform is inaccurate or misleading, please tell us through the contact page so we can correct it.",
    ],
  },
];

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const content = await fetchLegalContent("disclaimer");

  return {
    title: content?.title ?? "Disclaimer",
    description: content?.excerpt ?? "Important information about the SetuServe platform, third-party services and the limits of what we can promise.",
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
      slug="disclaimer"
      locale={locale}
      basePath="/disclaimer"
      fallbackTitle="Disclaimer"
      fallbackDescription="Important information about the SetuServe platform, third-party services and the limits of what we can promise."
      fallbackSections={sections}
    />
  );
}
