import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHero, SectionHeading, SiteContainer, SiteSection } from "@/components/site/site-container";
import { GrievanceForm } from "@/components/site/grievance-form";

export const metadata: Metadata = {
  title: "Grievance Redressal Centre",
  description:
    "File a complaint with SetuServe and track it with the unique ticket number you receive.",
};

const channels = [
  {
    type: "customer",
    label: "Customer Grievance",
    body: "A service you applied for was not delivered as described, or the charges were not as agreed.",
  },
  {
    type: "partner",
    label: "Partner Grievance",
    body: "A commission, payout or service charge that affects your centre does not match the agreement.",
  },
  {
    type: "investor",
    label: "Investor Grievance",
    body: "A query about the financial reporting or the governance of the platform as an investor.",
  },
  {
    type: "merchant",
    label: "Merchant Grievance",
    body: "A settlement or payout to a merchant that is not as recorded on the platform.",
  },
  {
    type: "field_agent",
    label: "Field Agent Grievance",
    body: "An incentive, payout or centre registration that concerns a field agent.",
  },
  {
    type: "privacy",
    label: "Privacy Grievance",
    body: "A request about your personal information, its use, sharing or erasure.",
  },
  {
    type: "payment_dispute",
    label: "Payment Dispute",
    body: "A transaction that was debited, credited or reversed in a way you do not recognise.",
  },
  {
    type: "fraud",
    label: "Fraud or Suspicious Activity Report",
    body: "Activity on the platform that you believe is fraudulent or unauthorised.",
  },
];

export default async function GrievancePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const selected = channels.find((channel) => channel.type === type);

  return (
    <>
      <PageHero
        eyebrow="Grievance Redressal Centre"
        title="File a complaint and track it with a ticket number"
        description="Every complaint is registered without an account and receives a unique ticket number. Keep that number — it is the only way to follow the complaint, and it protects your complaint from being seen by anyone else."
      >
        <Button
          asChild
          className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90"
        >
          <Link href="/grievance/track">Track an existing complaint</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <SectionHeading
            eyebrow="Complaint types"
            title="Choose the channel that fits your complaint"
            description="Each channel is reviewed by the team that owns it. Pick the one that matches the nature of the complaint."
          />

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {channels.map((channel) => {
              const active = selected?.type === channel.type;

              return (
                <Link
                  key={channel.type}
                  href={`/grievance?type=${channel.type}`}
                  className={`flex h-full flex-col rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
                    active
                      ? "border-brand-blue bg-brand-surface"
                      : "border-border bg-white hover:border-brand-blue"
                  }`}
                >
                  <span className="text-sm font-semibold">{channel.label}</span>
                  <span className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {channel.body}
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="mt-12 grid gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">How a complaint is handled</h2>
              <ol className="mt-4 space-y-4 text-sm leading-relaxed text-muted-foreground">
                <li>
                  <span className="font-medium text-foreground">1. Register.</span> Your complaint
                  is recorded in the register and receives a unique ticket number. Nothing is shared
                  outside the team that handles your complaint.
                </li>
                <li>
                  <span className="font-medium text-foreground">2. Acknowledge.</span> The ticket
                  number is the reference for every further message about the complaint, so you
                  never have to explain your case again.
                </li>
                <li>
                  <span className="font-medium text-foreground">3. Investigate.</span> The team that
                  owns the complaint type reviews the records, the application or the transaction
                  it concerns.
                </li>
                <li>
                  <span className="font-medium text-foreground">4. Resolve.</span> The outcome and
                  the resolution are recorded on the ticket, and you can read them at any time with
                  the tracking form.
                </li>
                <li>
                  <span className="font-medium text-foreground">5. Escalate.</span> If the outcome
                  does not resolve the matter, the grievance privacy policy explains the escalation
                  path and the escalation contact.
                </li>
              </ol>
            </div>

            <div>
              <h2 className="text-xl font-semibold tracking-tight">Your ticket number</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                A ticket is only opened for the email address the complaint was filed with. That is
                how a complaint stays private, and it is why the tracking form asks for both the
                ticket number and the email address.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                If you have a question that is not a complaint, the{" "}
                <Link href="/raise-a-ticket" className="text-brand-blue underline-offset-4 hover:underline">
                  support request form
                </Link>{" "}
                registers it with the same kind of reference number.
              </p>
            </div>
          </div>
        </SiteContainer>
      </SiteSection>

      <SiteSection tone="surface">
        <SiteContainer>
          <div className="mx-auto max-w-3xl">
            <GrievanceForm
              initialCategory={selected?.type ?? ""}
              title={selected ? `${selected.label} — file a complaint` : "File a complaint"}
              description={
                selected
                  ? selected.body
                  : "Tell us what happened. Every complaint receives a unique ticket number, which you can use to track it."
              }
            />
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
