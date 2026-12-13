import type { Metadata } from "next";
import Link from "next/link";

import {
  Building2Icon,
  HandshakeIcon,
  LineChartIcon,
  MapPinIcon,
  SparklesIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHero, SectionHeading, SiteContainer, SiteSection } from "@/components/site/site-container";
import { CounterArtwork, NetworkArtwork } from "@/components/site/graphics";

export const metadata: Metadata = {
  title: "About SetuServe",
  description:
    "SetuServe is a PAN-India digital service marketplace by ScoreCare Solutions OPC Private Limited, connecting service centres with customers.",
};

const milestones = [
  {
    title: "One platform, many services",
    body: "We bring banking, government, insurance and loan-related services into a single catalogue that partners can deliver from their own centres.",
    icon: Building2Icon,
  },
  {
    title: "Local centres, digital reach",
    body: "Customers discover services near them, while CSC centres, banking points and cyber cafes reach customers beyond their walk-in area.",
    icon: MapPinIcon,
  },
  {
    title: "Transparent for every side",
    body: "Applications move through a visible status timeline, and partners see their earnings, wallet balance and payouts clearly.",
    icon: LineChartIcon,
  },
  {
    title: "Built for scale across India",
    body: "Our network is designed for PAN-India coverage, with state and district-level onboarding for partners and field agents.",
    icon: SparklesIcon,
  },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About us"
        title="Connecting services with the people who need them"
        description="SetuServe is a digital service marketplace operated by ScoreCare Solutions OPC Private Limited. We connect customers with trusted, nearby service points — and help those centres grow into sustainable businesses."
      >
        <Button asChild className="min-h-12 bg-brand-orange px-6 text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="/become-a-partner">Become a Partner</Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="min-h-12 border-white/35 bg-white/5 px-6 text-white hover:bg-white/15 hover:text-white"
        >
          <Link href="/contact">Talk to us</Link>
        </Button>
      </PageHero>

      <SiteSection className="bg-brand-wash">
        <SiteContainer>
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SectionHeading
                eyebrow="Our mission"
                title="Make every service point count"
                description="Millions of service requests in India still start with a physical visit. We give centres the tools, catalogue and customers to serve more requests — online."
              />
              <div className="mt-8 rounded-2xl border border-border bg-white p-6 card-elevated">
                <div className="flex items-start gap-4">
                  <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-navy text-white">
                    <HandshakeIcon className="size-6" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Operated by ScoreCare Solutions</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      ScoreCare Solutions OPC Private Limited operates the SetuServe platform
                      and supports its partner network across India.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="lg:col-span-7">
              <div className="grid gap-5 sm:grid-cols-2">
                {milestones.map((item) => (
                  <Card
                    key={item.title}
                    className="card-lift h-full border-border/80 bg-white card-elevated"
                  >
                    <CardContent className="flex h-full flex-col gap-3 p-6">
                      <span className="inline-flex size-11 items-center justify-center rounded-xl bg-brand-surface text-brand-blue">
                        <item.icon className="size-5" aria-hidden="true" />
                      </span>
                      <h2 className="text-base font-semibold">{item.title}</h2>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {item.body}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </SiteContainer>
      </SiteSection>

      <SiteSection tone="surface">
        <SiteContainer>
          <SectionHeading
            eyebrow="Who we serve"
            title="Two sides, one network"
            align="center"
          />
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-white p-7 card-elevated">
              <h3 className="text-lg font-semibold">For service points</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
                {[
                  "CSC centres and Jan Seva Kendras",
                  "Banking points and bank correspondents",
                  "Digital seva kendras",
                  "Cyber cafes and mobile recharge shops",
                  "Loan agents, consultants and field agents",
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
              <Button asChild className="mt-6 min-h-11 bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90">
                <Link href="/partner-benefits">See partner benefits</Link>
              </Button>
            </div>
            <div className="rounded-2xl border border-border bg-white p-7 card-elevated">
              <h3 className="text-lg font-semibold">For customers</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
                {[
                  "Find a service point near you",
                  "Apply without repeated visits",
                  "Track your application status",
                  "Know the price before you pay",
                  "One platform across many service types",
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
              <Button asChild variant="outline" className="mt-6 min-h-11">
                <Link href="/services">Browse services</Link>
              </Button>
            </div>
          </div>
        </SiteContainer>
      </SiteSection>

      <SiteSection tone="navy" className="relative overflow-hidden bg-brand-mesh">
        <div className="absolute inset-0 bg-grid-lines-light opacity-60" aria-hidden="true" />
        <SiteContainer className="relative">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <SectionHeading
                eyebrow="Our reach"
                title="Growing state by state, centre by centre"
                description="Each activated service point becomes part of a network that customers can find and trust."
              />
              <Button asChild className="mt-8 min-h-12 bg-brand-orange px-6 text-brand-orange-foreground hover:bg-brand-orange/90">
                <Link href="/become-a-partner">Join the network</Link>
              </Button>
            </div>
            <div className="lg:col-span-6">
              <NetworkArtwork className="mx-auto w-full max-w-sm animate-float-slower drop-shadow-2xl" />
            </div>
          </div>
        </SiteContainer>
      </SiteSection>

      <SiteSection>
        <SiteContainer>
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <SectionHeading
                eyebrow="How we work"
                title="A service point that feels like a business, not a queue"
                description="Every counter on SetuServe is backed by a workflow: capture the request, serve the customer, record the outcome, get credited."
              />
              <Button asChild variant="outline" className="mt-8 min-h-12 px-6">
                <Link href="/how-it-works">See how it works</Link>
              </Button>
            </div>
            <div className="lg:col-span-5">
              <CounterArtwork className="mx-auto w-full max-w-md" />
            </div>
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
