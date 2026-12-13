import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { LEGAL_FOOTER_CATEGORIES } from "@/components/site/site-nav";
import { serverApiGet, siteOrigin } from "@/lib/server-api";
import type { PublicLegalLinksResponse } from "@/components/site/public-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Legal Policy Index",
  description:
    "Every policy, agreement and compliance document published by SetuServe — privacy, legal, payments and partner agreements.",
};

export default async function LegalIndexPage() {
  const origin = await siteOrigin();
  const data = await serverApiGet<PublicLegalLinksResponse>("/public/seo/legal-links");
  const links = data?.links ?? [];

  const groups = LEGAL_FOOTER_CATEGORIES.map((category) => ({
    ...category,
    links: links.filter((link) => link.category === category.category),
  })).filter((group) => group.links.length > 0);

  return (
    <>
      <PageHero
        eyebrow="Legal"
        title="Legal policy index"
        description="Every policy, agreement and compliance document of SetuServe in one place. Each document is published from the Admin Panel, so the wording and the effective date are always current."
      >
        <Button asChild className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="/grievance">Raise a grievance</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          {groups.length === 0 ? (
            <p className="mx-auto max-w-3xl text-sm leading-relaxed text-muted-foreground">
              The legal documents are being published at the moment. They appear here as soon as
              they are released, and the footer of every page links to them directly.
            </p>
          ) : (
            <div className="space-y-10">
              {groups.map((group) => (
                <section key={group.id}>
                  <h2 className="text-xl font-semibold tracking-tight">{group.title}</h2>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {group.links.map((link) => (
                      <li key={link.slug}>
                        <Link
                          href={link.path || `/legal/${link.slug}`}
                          className="inline-flex min-h-11 items-center text-sm font-medium text-brand-blue underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        >
                          {link.title}
                        </Link>
                        {link.effective_date ? (
                          <p className="text-xs text-muted-foreground">
                            Effective from {link.effective_date}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}

          <p className="mt-10 text-xs text-muted-foreground">
            SetuServe is operated by Scorecare Solutions OPC Private Limited. The canonical address
            of this index is {origin}/legal.
          </p>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
