import type { Metadata } from "next";
import Link from "next/link";

import {
  BarChart3Icon,
  BadgeCheckIcon,
  UsersIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHero, SectionHeading, SiteContainer, SiteSection } from "@/components/site/site-container";
import { FieldAgentForm } from "@/components/site/partner-forms";

export const metadata: Metadata = {
  title: "Become a Field Agent",
  description:
    "Apply as a SetuServe field agent — help service centres across India activate, onboard and grow their business.",
};

const roles = [
  {
    title: "Onboarding support",
    body: "Visit centres, explain the platform and help partners complete activation.",
    icon: UsersIcon,
  },
  {
    title: "Service delivery support",
    body: "Assist centres with applications, documentation and status updates for customers.",
    icon: BadgeCheckIcon,
  },
  {
    title: "Business growth",
    body: "Help partners pick the right services and grow their counter business.",
    icon: BarChart3Icon,
  },
];

export default function BecomeAFieldAgentPage() {
  return (
    <>
      <PageHero
        eyebrow="Field agents"
        title="Help service centres across India go digital"
        description="Field agents are the bridge between SetuServe and service points on the ground. If you are mobile, relationship-driven and know your area well, this is for you."
      >
        <Button asChild className="min-h-12 bg-brand-orange px-6 text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="#apply">Apply now</Link>
        </Button>
      </PageHero>

      <SiteSection className="bg-brand-wash">
        <SiteContainer>
          <SectionHeading
            eyebrow="What you will do"
            title="Roles available for field agents"
            align="center"
          />
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {roles.map((role) => (
              <div
                key={role.title}
                className="card-lift rounded-2xl border border-border bg-white p-7 card-elevated"
              >
                <span className="inline-flex size-12 items-center justify-center rounded-xl bg-brand-navy text-white shadow-md shadow-brand-navy/20">
                  <role.icon className="size-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-base font-semibold">{role.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{role.body}</p>
              </div>
            ))}
          </div>
        </SiteContainer>
      </SiteSection>

      <SiteSection tone="surface" id="apply">
        <SiteContainer>
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SectionHeading
                eyebrow="Apply"
                title="Field agent application"
                description="Share your details and the area you operate in. Our team will call you about onboarding."
              />
            </div>
            <div className="lg:col-span-7">
              <FieldAgentForm />
            </div>
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
