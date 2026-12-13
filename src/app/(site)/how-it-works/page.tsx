import type { Metadata } from "next";
import Link from "next/link";

import {
  CheckCircle2Icon,
  HandshakeIcon,
  LineChartIcon,
  UserCheckIcon,
  WalletIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";

export const metadata: Metadata = {
  title: "How It Works",
  description:
    "How SetuServe works: register as a partner, customers apply, you serve and get paid, then track your application and commission.",
};

const steps = [
  {
    title: "Register as a Partner",
    body: "Share your centre details — business name, owner, location and centre type. Our team reviews and activates your partner profile, then you sign in to your dashboard.",
    icon: UserCheckIcon,
    points: [
      "Submit the registration form with your centre and contact details",
      "Respond to verification requests (GST, PAN or address proof)",
      "Sign in with your partner login and explore available services",
    ],
  },
  {
    title: "Customer applies",
    body: "A customer near you selects a service on SetuServe and submits an application. The request is routed to your centre because you serve that category in that area.",
    icon: HandshakeIcon,
    points: [
      "Customer picks the service and any available product",
      "Customer details and documents are captured digitally",
      "Your centre receives the application with the complete checklist",
    ],
  },
  {
    title: "You serve & get paid",
    body: "You complete the service at your counter, upload the outcome and mark the application. The customer pays the service charge and your commission is calculated.",
    icon: WalletIcon,
    points: [
      "Complete the service and record the result",
      "Upload or verify the required documents",
      "Service charge and commission are credited to your wallet",
    ],
  },
  {
    title: "Track & earn commission",
    body: "Every application moves through a clear status timeline visible to you and the customer. Commission approvals, payouts and wallet transactions are tracked in the same place.",
    icon: LineChartIcon,
    points: [
      "Follow status history for each application",
      "Track commission generation, approval and payout",
      "Export your wallet statement whenever you need it",
    ],
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <PageHero
        eyebrow="How it works"
        title="From registration to payout in four steps"
        description="SetuServe turns a walk-in service into a trackable, digital workflow — for the customer and for your centre."
        align="center"
      >
        <Button asChild className="min-h-12 bg-brand-orange px-6 text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="/become-a-partner">Become a Partner</Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="min-h-12 border-white/35 bg-white/5 px-6 text-white hover:bg-white/15 hover:text-white"
        >
          <Link href="/track">Track an application</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <ol className="relative space-y-8">
            <span
              aria-hidden="true"
              className="absolute left-[1.75rem] top-6 bottom-6 hidden w-px bg-gradient-to-b from-brand-blue/40 via-brand-orange/40 to-transparent sm:block"
            />
            {steps.map((step, index) => (
              <li key={step.title} className="relative">
                <div className="card-lift grid gap-6 rounded-2xl border border-border bg-white p-6 card-elevated sm:p-8 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <div className="flex items-center gap-4">
                      <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand-navy text-white shadow-lg shadow-brand-navy/20">
                        <step.icon className="size-6" aria-hidden="true" />
                      </span>
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-blue">
                          Step {index + 1}
                        </span>
                        <h2 className="mt-1 text-xl font-semibold tracking-tight">{step.title}</h2>
                      </div>
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                      {step.body}
                    </p>
                  </div>
                  <div className="lg:col-span-7">
                    <ul className="grid gap-3 rounded-xl bg-brand-surface p-5 text-sm text-muted-foreground">
                      {step.points.map((point) => (
                        <li key={point} className="flex items-start gap-2">
                          <CheckCircle2Icon
                            className="mt-0.5 size-4 shrink-0 text-brand-blue"
                            aria-hidden="true"
                          />
                          {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
