import type { Metadata } from "next";
import Link from "next/link";

import {
  CreditCardIcon,
  FileTextIcon,
  LifeBuoyIcon,
  UserCogIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHero, SectionHeading, SiteContainer, SiteSection } from "@/components/site/site-container";
import { FaqAccordion } from "@/components/site/faq-accordion";

export const metadata: Metadata = {
  title: "Help & Support",
  description:
    "Answers to common questions about partner accounts, applications, wallet, commission and payouts on SetuServe.",
};

const topics = [
  {
    icon: UserCogIcon,
    title: "Partner account & onboarding",
    body: "How to register your centre, what documents are needed for verification, and how long activation usually takes.",
  },
  {
    icon: FileTextIcon,
    title: "Applications & status",
    body: "How applications are routed to centres, what each status means, and what to do if a customer says their application is stuck.",
  },
  {
    icon: CreditCardIcon,
    title: "Wallet, commission & payouts",
    body: "How service charges and commission are credited, how commission approvals work and how to request a payout.",
  },
  {
    icon: LifeBuoyIcon,
    title: "Platform usage",
    body: "Signing in, resetting a password, updating centre details, and using the tracking page for a customer.",
  },
];

export default function HelpSupportPage() {
  return (
    <>
      <PageHero
        eyebrow="Help & support"
        title="Answers to the questions we hear most"
        description="Start with the topics below, or track an application directly using the code and mobile number provided to the customer."
      >
        <Button asChild className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="/track">Track a service</Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="min-h-11 border-brand-navy-foreground/40 bg-transparent text-brand-navy-foreground hover:bg-brand-navy-foreground/10 hover:text-brand-navy-foreground"
        >
          <Link href="/contact">Contact us</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <SectionHeading eyebrow="Topics" title="What do you need help with?" />
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {topics.map((topic) => (
              <div
                key={topic.title}
                className="card-lift rounded-2xl border border-border bg-white p-6 card-elevated"
              >
                <span className="inline-flex size-11 items-center justify-center rounded-xl bg-brand-surface text-brand-blue">
                  <topic.icon className="size-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-base font-semibold">{topic.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{topic.body}</p>
              </div>
            ))}
          </div>
        </SiteContainer>
      </SiteSection>

      <SiteSection tone="surface">
        <SiteContainer>
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <SectionHeading
                eyebrow="FAQ"
                title="Frequently asked questions"
                description="Answers published by the SetuServe team."
              />
            </div>
            <div className="lg:col-span-8">
              <FaqAccordion />
            </div>
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
