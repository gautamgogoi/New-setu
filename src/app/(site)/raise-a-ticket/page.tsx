import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { GrievanceForm } from "@/components/site/grievance-form";

export const metadata: Metadata = {
  title: "Raise a Ticket",
  description:
    "Send a support request to SetuServe and receive a reference number you can track.",
};

export default function RaiseATicketPage() {
  return (
    <>
      <PageHero
        eyebrow="Support Centre"
        title="Raise a ticket"
        description="A support request is registered in the same trackable register as a complaint, so it also receives a unique reference number. Use it for anything about your account, your wallet, your centre or an application that is not a formal complaint."
      >
        <Button
          asChild
          variant="outline"
          className="min-h-11 border-brand-navy-foreground/40 bg-transparent text-brand-navy-foreground hover:bg-brand-navy-foreground/10 hover:text-brand-navy-foreground"
        >
          <Link href="/help-support">Read the help centre</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <div className="mx-auto max-w-3xl">
            <GrievanceForm
              initialCategory="support"
              title="Raise a ticket"
              description="Describe the request. You receive a unique reference number straight away, and you can follow the request with it."
              submitLabel="Raise ticket"
            />
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
