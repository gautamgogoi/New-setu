import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { TrackServiceForm } from "@/components/site/track-service";

export const metadata: Metadata = {
  title: "Track Service",
  description:
    "Track your SetuServe application status using the application code and the mobile number used to apply.",
};

export default function TrackPage() {
  return (
    <>
      <PageHero
        eyebrow="Track service"
        title="Follow your application every step of the way"
        description="Enter your application code and mobile number to see the current status and the full history of your service request."
      >
        <Button asChild variant="outline" className="min-h-11 border-brand-navy-foreground/40 bg-transparent text-brand-navy-foreground hover:bg-brand-navy-foreground/10 hover:text-brand-navy-foreground">
          <Link href="/help-support">Need help?</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <TrackServiceForm />
        </SiteContainer>
      </SiteSection>
    </>
  );
}
