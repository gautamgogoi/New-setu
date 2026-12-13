import type { Metadata } from "next";

import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { ServiceDetail } from "@/components/site/service-detail";

export const metadata: Metadata = {
  title: "Service details",
  description: "Eligibility, documents, charges and how to apply for this SetuServe service.",
};

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <>
      <PageHero
        eyebrow="Services"
        title="Service details"
        description="Everything a customer or partner needs for this service."
      />
      <SiteSection>
        <SiteContainer>
          <ServiceDetail slug={slug} />
        </SiteContainer>
      </SiteSection>
    </>
  );
}
