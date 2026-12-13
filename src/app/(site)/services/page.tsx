import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { ServicesBrowser } from "@/components/site/services-browser";

export const metadata: Metadata = {
  title: "Services",
  description:
    "Browse the service categories available on SetuServe — banking, government, insurance, loan assistance and more.",
};

export default function ServicesPage() {
  return (
    <>
      <PageHero
        eyebrow="Service catalogue"
        title="Services your customers ask for, delivered by centres near them"
        description="Every category below is served through registered SetuServe partners. Prices, eligibility and documents are listed for each service."
      >
        <Button asChild className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="/become-a-partner">Become a Partner</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <ServicesBrowser />
        </SiteContainer>
      </SiteSection>
    </>
  );
}
