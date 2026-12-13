import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { BlogIndex } from "@/components/site/blog-content";
import { siteOrigin } from "@/lib/server-api";

export async function generateMetadata(): Promise<Metadata> {
  const origin = await siteOrigin();

  const title = "Blog — Guides on credit, loans and running a service centre";
  const description =
    "Practical guides for service centres, field agents and customers using the SetuServe platform. Read about CIBIL, loans, documentation and earning partner commission.";

  return {
    title,
    description,
    alternates: { canonical: `${origin}/blog` },
    openGraph: {
      type: "website",
      url: `${origin}/blog`,
      title,
      description,
      siteName: "SetuServe",
      locale: "en_IN",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default function BlogPage() {
  return (
    <>
      <PageHero
        eyebrow="Blog"
        title="Guides, updates and practical tips"
        description="Practical guidance for running a service centre, onboarding customers and making the most of SetuServe."
      >
        <Button asChild className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="/become-a-partner">Become a Partner</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <BlogIndex />
        </SiteContainer>
      </SiteSection>
    </>
  );
}
