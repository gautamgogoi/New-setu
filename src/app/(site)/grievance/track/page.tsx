import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { GrievanceTrackForm } from "@/components/site/grievance-form";

export const metadata: Metadata = {
  title: "Track a Complaint",
  description:
    "Track a SetuServe complaint with the unique ticket number and the email address it was filed with.",
};

export default function GrievanceTrackPage() {
  return (
    <>
      <PageHero
        eyebrow="Grievance Redressal Centre"
        title="Track your complaint"
        description="Every complaint you filed has a unique ticket number. Enter that number with the email address you used, and you can read the current status and the resolution at any time."
      >
        <Button asChild variant="outline" className="min-h-11 border-brand-navy-foreground/40 bg-transparent text-brand-navy-foreground hover:bg-brand-navy-foreground/10 hover:text-brand-navy-foreground">
          <Link href="/grievance">File a new complaint</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <div className="mx-auto max-w-3xl">
            <GrievanceTrackForm />
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
