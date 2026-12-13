import type { Metadata } from "next";
import Link from "next/link";

import {
  HandshakeIcon,
  LifeBuoyIcon,
  MapPinnedIcon,
  SearchIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHero, SectionHeading, SiteContainer, SiteSection } from "@/components/site/site-container";
import { ContactDetails } from "@/components/site/contact-details";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Get in touch with SetuServe — partner onboarding, service queries, feedback and support.",
};

const channels = [
  {
    icon: HandshakeIcon,
    title: "Partner onboarding",
    body: "Want to run a service centre on SetuServe? Register your centre and our partner team will get in touch.",
    href: "/become-a-partner",
    cta: "Register your centre",
  },
  {
    icon: MapPinnedIcon,
    title: "Field agent opportunities",
    body: "Are you a field agent or relationship manager? Apply and we will call you about openings in your area.",
    href: "/become-a-field-agent",
    cta: "Apply as field agent",
  },
  {
    icon: SearchIcon,
    title: "Existing application",
    body: "Already applied for a service? Track the current status and full history of your application.",
    href: "/track",
    cta: "Track your service",
  },
  {
    icon: LifeBuoyIcon,
    title: "Help & support",
    body: "Common questions about partner accounts, wallet, commission payouts and platform usage.",
    href: "/help-support",
    cta: "Open help centre",
  },
];

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="We are here to help"
        description="Questions about partnering, a service you applied for, or feedback on your experience — reach us through any of these channels."
      >
        <Button
          asChild
          className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90"
        >
          <Link href="/help-support">Visit help & support</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <SectionHeading eyebrow="Reach us" title="Contact details" align="center" />
          <div className="mt-8">
            <ContactDetails />
          </div>
        </SiteContainer>
      </SiteSection>

      <SiteSection tone="surface" className="relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-lines opacity-60" aria-hidden="true" />
        <SiteContainer>
          <SectionHeading
            eyebrow="Quick help"
            title="Pick the fastest route"
            description="These links answer the most common requests without waiting for a reply."
          />
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {channels.map((channel) => (
              <Card
                key={channel.title}
                className="card-lift flex h-full flex-col border-border/80 bg-white card-elevated"
              >
                <CardContent className="flex h-full flex-col gap-3 p-6">
                  <span className="inline-flex size-11 items-center justify-center rounded-xl bg-brand-navy text-white shadow-md shadow-brand-navy/20">
                    <channel.icon className="size-5" aria-hidden="true" />
                  </span>
                  <h2 className="text-base font-semibold">{channel.title}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{channel.body}</p>
                  <Button asChild variant="outline" className="mt-auto min-h-11 w-full">
                    <Link href={channel.href}>{channel.cta}</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
