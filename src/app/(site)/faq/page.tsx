import type { Metadata } from "next";
import Link from "next/link";

import { serverApiGet, siteOrigin } from "@/lib/server-api";
import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { SeoFaqList } from "@/components/site/seo-faq-list";

type PublicFaq = {
  id: number;
  question: string;
  answer: string;
  category: string;
  service_id: number | null;
  seo_location_id: number | null;
};

type FaqResponse = {
  faqs?: PublicFaq[];
  schema?: Record<string, unknown>;
};


export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const origin = await siteOrigin();
  const title = "Frequently asked questions about SetuServe";
  const description =
    "Answers to the common questions about our services, partner onboarding, applications, charges, payouts and how a request reaches a service point.";

  return {
    title,
    description,
    alternates: { canonical: `${origin}/faq` },
    openGraph: {
      type: "website",
      url: `${origin}/faq`,
      title,
      description,
      siteName: "SetuServe",
      locale: "en_IN",
    },
  };
}

export default async function FaqPage() {
  const data = await serverApiGet<FaqResponse>("/public/seo/faqs");
  const faqs = Array.isArray(data?.faqs) ? data.faqs : [];
  const schema = data?.schema;

  return (
    <>
      {schema ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ) : null}

      <PageHero
        eyebrow="Help centre"
        title="The questions people ask us most"
        description="If your question is not answered here, our support team replies on the contact page — usually within one working day."
      >
        <Button asChild className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="/contact">Ask a question</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <SeoFaqList faqs={faqs} />
        </SiteContainer>
      </SiteSection>
    </>
  );
}
