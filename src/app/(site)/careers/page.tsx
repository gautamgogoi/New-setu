import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHero, SectionHeading, SiteContainer, SiteSection } from "@/components/site/site-container";

export const metadata: Metadata = {
  title: "Careers",
  description:
    "Work with SetuServe — the roles we engage for, how we hire and how to send an introduction.",
};

const roles = [
  {
    title: "Platform & Product Engineering",
    body: "The catalogue, the application flow, the partner panels and the tracking that every service depends on.",
  },
  {
    title: "Partner Network & Onboarding",
    body: "The people who register service centres, verify them and keep the partner network healthy in every state.",
  },
  {
    title: "Field Operations & Relationship Management",
    body: "The roles that work with centres and field agents in the field, on site and on the ground.",
  },
  {
    title: "Service Support & Grievance Redressal",
    body: "The team that answers customers and partners, and reviews the complaints that need an impartial decision.",
  },
  {
    title: "Finance, Compliance & Risk",
    body: "The wallet, the commission cycle, the payouts, the reconciliation and the controls around them.",
  },
];

export default function CareersPage() {
  return (
    <>
      <PageHero
        eyebrow="Company"
        title="Careers"
        description="SetuServe is a digital services platform that connects people, service centres and the institutions they need to reach. We hire for the teams that make that work in every state we operate in."
      >
        <Button asChild className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="/contact">Send an introduction</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <SectionHeading
            eyebrow="Where we need people"
            title="The roles we engage for"
            description="We publish the areas we build teams in rather than a list of openings that changes every week. If one of them fits you, send us an introduction and tell us where you want to work."
          />

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {roles.map((role) => (
              <Card
                key={role.title}
                className="card-lift flex h-full flex-col border-border/80 bg-white card-elevated"
              >
                <CardContent className="flex h-full flex-col gap-2 p-6">
                  <h2 className="text-base font-semibold">{role.title}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{role.body}</p>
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
              <h2 className="text-2xl font-semibold tracking-tight">How we hire</h2>
              <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
                <li>
                  <span className="font-medium text-foreground">A conversation first.</span> We start
                  with a call about the work and the role. You will get an honest answer about the
                  role, the team and the stage the platform is at.
                </li>
                <li>
                  <span className="font-medium text-foreground">A practical discussion.</span> For
                  the roles where it makes sense, we discuss real situations from the work rather
                  than abstract questions.
                </li>
                <li>
                  <span className="font-medium text-foreground">A clear decision.</span> We tell you
                  where you stand and why, and we do not keep a candidate waiting without an
                  answer.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Send an introduction</h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Send us a short introduction through the contact page: the role you are interested
                in, the state or city you would work in, your mobile number and your email address.
                Please do not send identity documents, bank details or other personal records — they
                are only collected once we have agreed to work together.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                We keep every introduction on record, so if a role opens later we can come back to
                the people who already wrote to us.
              </p>
              <Button asChild className="mt-6 min-h-11 bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90">
                <Link href="/contact">Open the contact page</Link>
              </Button>
            </div>
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
