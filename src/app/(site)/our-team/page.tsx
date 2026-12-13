import type { Metadata } from "next";
import Link from "next/link";

import {
  Building2Icon,
  HandshakeIcon,
  LifeBuoyIcon,
  ShieldCheckIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHero, SectionHeading, SiteContainer, SiteSection } from "@/components/site/site-container";

export const metadata: Metadata = {
  title: "Our Team",
  description:
    "The teams that run SetuServe — platform, partner network, field agents, service support, finance and compliance.",
};

const teams = [
  {
    icon: Building2Icon,
    title: "Platform & Product",
    body: "Keeps the catalogue, the application flow, the tracking and the partner panels working, and publishes the service information the website shows.",
  },
  {
    icon: HandshakeIcon,
    title: "Partner Network",
    body: "Onboards service centres, reviews registrations and keeps the retail partner and distributor relationships in good order.",
  },
  {
    icon: UsersIcon,
    title: "Field Agents & Relationship Managers",
    body: "Works in the field: supports centres, verifies registrations, collects documents and follows up on applications.",
  },
  {
    icon: LifeBuoyIcon,
    title: "Service Support",
    body: "Answers the questions of customers and partners about applications, charges, payouts and the status of a request.",
  },
  {
    icon: WalletIcon,
    title: "Finance & Compliance",
    body: "Handles the wallet, commission approvals, payouts, reconciliation and the financial controls of the platform.",
  },
  {
    icon: ShieldCheckIcon,
    title: "Grievance Redressal",
    body: "Reviews complaints independently of the team that caused them, decides the resolution and keeps the register honest.",
  },
];

export default function OurTeamPage() {
  return (
    <>
      <PageHero
        eyebrow="Company"
        title="Our team"
        description="SetuServe is operated by Scorecare Solutions OPC Private Limited. The platform is run by a set of teams that each own one part of the service, so a request always reaches somebody who can act on it."
      >
        <Button asChild className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="/contact">Get in touch</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <SectionHeading
            eyebrow="How we are organised"
            title="Six teams, one platform"
            description="We publish the structure of the organisation rather than individual profiles, because the way a request is handled matters more to a partner or a customer than a list of names."
          />

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((team) => (
              <Card
                key={team.title}
                className="card-lift flex h-full flex-col border-border/80 bg-white card-elevated"
              >
                <CardContent className="flex h-full flex-col gap-3 p-6">
                  <span className="inline-flex size-11 items-center justify-center rounded-xl bg-brand-navy text-white shadow-md shadow-brand-navy/20">
                    <team.icon className="size-5" aria-hidden="true" />
                  </span>
                  <h2 className="text-base font-semibold">{team.title}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{team.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </SiteContainer>
      </SiteSection>

      <SiteSection tone="surface">
        <SiteContainer>
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">How a request travels</h2>
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
                <li>
                  <span className="font-medium text-foreground">1. It enters the platform.</span>{" "}
                  An application, a registration or a complaint is recorded with a reference, so it
                  never depends on a person remembering a conversation.
                </li>
                <li>
                  <span className="font-medium text-foreground">2. It is routed to the owner.</span>{" "}
                  The request reaches the team that owns it — service support, the partner network,
                  finance or the grievance redressal team.
                </li>
                <li>
                  <span className="font-medium text-foreground">3. It is answered on the record.</span>{" "}
                  The answer is written against the reference, so the person who asked and the
                  person who answers both see the same thing.
                </li>
                <li>
                  <span className="font-medium text-foreground">4. It can be escalated.</span>{" "}
                  A complaint can be escalated through the grievance redressal policy, and an
                  investor question through the investor relations channel.
                </li>
              </ol>
            </div>

            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Working with us</h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                We work with three groups: service centres that deliver the services, field agents
                and relationship managers who support those centres on the ground, and the
                institutions that the services are delivered for.
              </p>
              <ul className="mt-5 space-y-2 text-sm">
                <li>
                  <Link
                    href="/become-a-partner"
                    className="inline-flex min-h-11 items-center font-medium text-brand-blue underline-offset-4 hover:underline"
                  >
                    Become a service centre partner
                  </Link>
                </li>
                <li>
                  <Link
                    href="/become-a-field-agent"
                    className="inline-flex min-h-11 items-center font-medium text-brand-blue underline-offset-4 hover:underline"
                  >
                    Become a field agent
                  </Link>
                </li>
                <li>
                  <Link
                    href="/investor-relations"
                    className="inline-flex min-h-11 items-center font-medium text-brand-blue underline-offset-4 hover:underline"
                  >
                    Investor relations
                  </Link>
                </li>
                <li>
                  <Link
                    href="/careers"
                    className="inline-flex min-h-11 items-center font-medium text-brand-blue underline-offset-4 hover:underline"
                  >
                    Work with us
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
