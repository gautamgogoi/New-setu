import type { Metadata } from "next";
import Link from "next/link";

import {
  BadgeCheckIcon,
  CircleDollarSignIcon,
  ClipboardCheckIcon,
  RocketIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHero, SectionHeading, SiteContainer, SiteSection } from "@/components/site/site-container";
import { CounterArtwork } from "@/components/site/graphics";
import { PartnerRegistrationForm } from "@/components/site/partner-forms";

export const metadata: Metadata = {
  title: "Become a Partner",
  description:
    "Join SetuServe as a service centre — register your CSC centre, banking point, digital seva kendra or cyber cafe and start serving customers.",
};

const steps = [
  {
    title: "Submit your details",
    body: "Share your centre information, location and the kind of services you already handle.",
    icon: ClipboardCheckIcon,
  },
  {
    title: "Verification & activation",
    body: "Our partner team verifies the details and activates your centre on the platform.",
    icon: BadgeCheckIcon,
  },
  {
    title: "Start serving",
    body: "Customer applications in your area reach your centre, and you complete the service at your counter.",
    icon: RocketIcon,
  },
  {
    title: "Get paid",
    body: "Service charges and commissions are credited to your SetuServe wallet and paid out as per your plan.",
    icon: CircleDollarSignIcon,
  },
];

export default function BecomeAPartnerPage() {
  return (
    <>
      <PageHero
        eyebrow="Partner with us"
        title="Turn your centre into a digital service business"
        description="SetuServe brings customer demand to your doorstep and gives you the tools to serve it professionally — with tracking, wallet and commission built in."
      >
        <Button
          asChild
          className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90"
        >
          <Link href="#registration">Start registration</Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="min-h-11 border-brand-navy-foreground/40 bg-transparent text-brand-navy-foreground hover:bg-brand-navy-foreground/10 hover:text-brand-navy-foreground"
        >
          <Link href="/partner-benefits">See the benefits</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <SectionHeading
            eyebrow="Getting started"
            title="Onboarding in four steps"
            description="We keep the process simple so your centre is live and earning quickly."
          />
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="card-lift rounded-2xl border border-border bg-white p-6 card-elevated"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex size-12 items-center justify-center rounded-xl bg-brand-navy text-white shadow-md shadow-brand-navy/20">
                    <step.icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="text-3xl font-semibold tracking-tight text-brand-blue/20">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h2 className="mt-4 text-base font-semibold">{step.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </SiteContainer>
      </SiteSection>

      <SiteSection tone="surface" id="registration">
        <SiteContainer>
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SectionHeading
                eyebrow="Registration"
                title="Register your centre"
                description="Fill the form once. Our team verifies the details and activates your partner profile on SetuServe."
              />
              <ul className="mt-6 space-y-3 text-sm text-muted-foreground">
                {[
                  "We typically respond within 2 working days",
                  "You need a working mobile number linked to the centre",
                  "GST, PAN and address proof may be asked during verification",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-orange" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <CounterArtwork className="mt-8 w-full max-w-sm" />

              <Card className="mt-8 border-border/80 bg-white card-elevated">
                <CardContent className="p-5">
                  <h3 className="text-sm font-semibold">Prefer to start with a login?</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Create your partner account first, then complete verification from your
                    dashboard.
                  </p>
                  <Button asChild variant="outline" className="mt-4 min-h-11">
                    <Link href="/partner-registration">Create partner account</Link>
                  </Button>
                </CardContent>
              </Card>
            </div>
            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-border bg-white p-5 sm:p-7 card-elevated">
                <PartnerRegistrationForm />
              </div>
            </div>
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
