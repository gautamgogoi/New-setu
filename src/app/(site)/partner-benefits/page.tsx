import type { Metadata } from "next";
import Link from "next/link";

import {
  BadgeCheckIcon,
  HandshakeIcon,
  LineChartIcon,
  MapPinIcon,
  ShieldCheckIcon,
  SparklesIcon,
  WalletIcon,
  WrenchIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHero, SectionHeading, SiteContainer, SiteSection } from "@/components/site/site-container";
import { CounterArtwork } from "@/components/site/graphics";

export const metadata: Metadata = {
  title: "Partner Benefits",
  description:
    "What SetuServe partners gain: more customers, transparent tracking, digital wallet, commission earnings and dedicated field support.",
};

const benefits = [
  {
    title: "More customers, no marketing spend",
    body: "Customers search for services near them on SetuServe. When they pick a category, centres in that area are surfaced — including yours.",
    icon: MapPinIcon,
  },
  {
    title: "Commission on every service",
    body: "Each completed service earns your agreed commission, credited to your wallet alongside the service charge.",
    icon: LineChartIcon,
  },
  {
    title: "A digital wallet for your business",
    body: "Wallet balance, service charges, commission credits and payouts are all visible in one place, with a statement you can export.",
    icon: WalletIcon,
  },
  {
    title: "End-to-end application tracking",
    body: "Every application moves through a visible status timeline, so you always know what to do next and what is pending.",
    icon: BadgeCheckIcon,
  },
  {
    title: "Digital document and form tools",
    body: "Collect customer details and documents digitally, with built-in rules so nothing is missing when the application moves forward.",
    icon: WrenchIcon,
  },
  {
    title: "Field and relationship support",
    body: "Relationship managers and field agents help you onboard, activate your centre and introduce new services.",
    icon: HandshakeIcon,
  },
  {
    title: "Multi-service capability",
    body: "One account lets you serve banking, government, insurance, travel and loan-related services — not just one line of business.",
    icon: SparklesIcon,
  },
  {
    title: "Transparent payouts",
    body: "Payout requests, approvals and settlements are tracked for you, with no hidden deductions between request and credit.",
    icon: ShieldCheckIcon,
  },
];

export default function PartnerBenefitsPage() {
  return (
    <>
      <PageHero
        eyebrow="Partner benefits"
        title="Everything a service centre gains by joining SetuServe"
        description="SetuServe is built to help small and medium centres compete for digital demand while keeping their business transparent and predictable."
      >
        <Button asChild className="min-h-12 bg-brand-orange px-6 text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="/become-a-partner">Become a Partner</Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="min-h-12 border-white/35 bg-white/5 px-6 text-white hover:bg-white/15 hover:text-white"
        >
          <Link href="/become-a-field-agent">Become a Field Agent</Link>
        </Button>
      </PageHero>

      <SiteSection className="bg-brand-wash">
        <SiteContainer>
          <SectionHeading
            eyebrow="What you get"
            title="Built for the way a service centre actually works"
            description="Every benefit below maps to something you can use at your counter today."
            align="center"
          />
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map((benefit) => (
              <Card
                key={benefit.title}
                className="card-lift h-full border-border/80 bg-white card-elevated"
              >
                <CardContent className="flex h-full flex-col gap-3 p-6">
                  <span className="inline-flex size-12 items-center justify-center rounded-xl bg-brand-navy text-white shadow-md shadow-brand-navy/20">
                    <benefit.icon className="size-5" aria-hidden="true" />
                  </span>
                  <h2 className="text-base font-semibold">{benefit.title}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{benefit.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </SiteContainer>
      </SiteSection>

      <SiteSection tone="navy" className="relative overflow-hidden bg-brand-mesh">
        <div className="absolute inset-0 bg-grid-lines-light opacity-60" aria-hidden="true" />
        <SiteContainer className="relative">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <SectionHeading
                eyebrow="Getting started"
                title="Ready to take the first step?"
                description="Register your centre and start receiving customer applications in your area."
              />
              <ul className="mt-6 space-y-3 text-sm text-white/85">
                {[
                  "We typically respond within 2 working days",
                  "You need a working mobile number linked to the centre",
                  "GST, PAN and address proof may be asked during verification",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span
                      className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-orange"
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button
                  asChild
                  className="min-h-12 bg-brand-orange px-6 text-brand-orange-foreground hover:bg-brand-orange/90"
                >
                  <Link href="/become-a-partner">Register your centre</Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="min-h-12 border-white/35 bg-white/5 px-6 text-white hover:bg-white/15 hover:text-white"
                >
                  <Link href="/partner-registration">Create partner account</Link>
                </Button>
              </div>
            </div>
            <div className="lg:col-span-5">
              <CounterArtwork className="mx-auto w-full max-w-md drop-shadow-2xl" />
            </div>
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
