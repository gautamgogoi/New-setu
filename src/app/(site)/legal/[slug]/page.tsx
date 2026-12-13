import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { LegalDocument } from "@/components/site/legal-document";
import { fetchLegalContent } from "@/lib/legal";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const content = await fetchLegalContent(slug);

  return {
    title: content?.title ?? "Legal Policy",
    description:
      content?.excerpt ??
      "The policies, agreements and compliance documents published by SetuServe.",
  };
}

export default async function LegalPolicyPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ locale?: string }>;
}) {
  const { slug } = await params;
  const { locale } = await searchParams;

  const content = await fetchLegalContent(slug, locale);

  if (!content) {
    return (
      <>
        <PageHero
          eyebrow="Legal"
          title="This policy is temporarily unavailable"
          description="The policy could not be loaded from the content manager at this moment."
        >
          <Button asChild className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90">
            <Link href="/legal">Open the legal policy index</Link>
          </Button>
        </PageHero>
        <SiteSection>
          <SiteContainer>
            <p className="mx-auto max-w-3xl text-sm leading-relaxed text-muted-foreground">
              Every policy of SetuServe is published from the Admin Panel, so the wording, the
              effective date and the languages of a policy are always the current version. Please
              open the legal policy index and choose the document you need, or write to us through
              the contact page.
            </p>
          </SiteContainer>
        </SiteSection>
      </>
    );
  }

  return (
    <LegalDocument
      slug={slug}
      locale={locale}
      basePath={`/legal/${slug}`}
      fallbackTitle={content.title}
      fallbackDescription={content.excerpt ?? ""}
    />
  );
}
