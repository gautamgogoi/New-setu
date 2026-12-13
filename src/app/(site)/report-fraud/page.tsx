import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { GrievanceForm } from "@/components/site/grievance-form";

export const metadata: Metadata = {
  title: "Report Fraud",
  description:
    "Report fraudulent or unauthorised activity on the SetuServe platform and receive a ticket number.",
};

export default function ReportFraudPage() {
  return (
    <>
      <PageHero
        eyebrow="Support Centre"
        title="Report fraud or suspicious activity"
        description="If something on the platform looks fraudulent or was done without your authorisation, report it here. The report is registered with a unique ticket number so it can be investigated and tracked."
      >
        <Button
          asChild
          variant="outline"
          className="min-h-11 border-brand-navy-foreground/40 bg-transparent text-brand-navy-foreground hover:bg-brand-navy-foreground/10 hover:text-brand-navy-foreground"
        >
          <Link href="/grievance/track">Track an existing report</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <div className="mx-auto max-w-3xl">
            <GrievanceForm
              initialCategory="fraud"
              title="Report fraudulent activity"
              description="Tell us what you saw, with the application code, the transaction reference or the account involved. Include what you have already done, such as changing a password or contacting your bank."
              submitLabel="Submit report"
            />
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
