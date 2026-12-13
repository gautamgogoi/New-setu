import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHero, SectionHeading, SiteContainer, SiteSection } from "@/components/site/site-container";

export const metadata: Metadata = {
  title: "Investor Relations",
  description:
    "Information for investors about SetuServe, operated by Scorecare Solutions OPC Private Limited.",
};

const facts = [
  {
    title: "What the company is",
    body: "SetuServe is a digital services platform. It connects people, service centres and the institutions they need to reach, and it carries the application, the tracking, the service charge and the commission cycle.",
  },
  {
    title: "Who operates it",
    body: "SetuServe is operated by Scorecare Solutions OPC Private Limited, an Indian private limited company. The company is the legal counterparty for every platform contract, partner agreement and payout.",
  },
  {
    title: "What the platform earns from",
    body: "The platform earns a service charge on the services delivered through it, and pays commission to the partners and field agents who deliver them. The charge, the commission and the payout cycle are recorded for every transaction on the platform.",
  },
  {
    title: "What this page does not do",
    body: "This website does not publish financial statements, a valuation, or an offer of securities. Nothing on this page is an offer to buy or sell any financial instrument, and nothing on it is financial advice.",
  },
];

export default function InvestorRelationsPage() {
  return (
    <>
      <PageHero
        eyebrow="Company"
        title="Investor relations"
        description="Information for investors about SetuServe, the platform operated by Scorecare Solutions OPC Private Limited. This channel is about information. A complaint is a different thing, and it has its own channel."
      >
        <Button asChild className="min-h-11 bg-brand-orange text-brand-orange-foreground hover:bg-brand-orange/90">
          <Link href="/grievance?type=investor">Investor grievance</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <SectionHeading
            eyebrow="The company"
            title="What an investor is looking at"
            description="We keep this page factual. Where a document does not exist yet, we say so instead of publishing a placeholder."
          />

          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {facts.map((fact) => (
              <Card
                key={fact.title}
                className="flex h-full flex-col border-border/80 bg-white card-elevated"
              >
                <CardContent className="flex h-full flex-col gap-2 p-6">
                  <h2 className="text-base font-semibold">{fact.title}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{fact.body}</p>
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
              <h2 className="text-2xl font-semibold tracking-tight">Two different channels</h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                An investor relation enquiry is a request for information. An investor grievance is
                a complaint. They are handled by different teams and they are tracked differently,
                so they are kept apart.
              </p>
              <ul className="mt-5 space-y-3 text-sm">
                <li className="rounded-xl border border-border bg-white p-4">
                  <span className="font-medium text-foreground">Investor relations</span>
                  <p className="mt-1 text-muted-foreground">
                    For information about the company, the platform and the governance of the
                    business. Write to{" "}
                    <a
                      href="mailto:investors@setuserve.com"
                      className="text-brand-blue underline-offset-4 hover:underline"
                    >
                      investors@setuserve.com
                    </a>{" "}
                    or use the contact page.
                  </p>
                </li>
                <li className="rounded-xl border border-border bg-white p-4">
                  <span className="font-medium text-foreground">Investor grievance</span>
                  <p className="mt-1 text-muted-foreground">
                    For a complaint that needs a decision and a resolution. It is filed in the
                    grievance register and receives a ticket number that can be tracked.
                  </p>
                  <Link
                    href="/grievance?type=investor"
                    className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-brand-blue underline-offset-4 hover:underline"
                  >
                    File an investor grievance
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-2xl font-semibold tracking-tight">How we respond</h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Information requests are answered in writing through the address you write to, and
                the response is recorded against the enquiry so the same question is not answered
                differently twice.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                If you have a grievance, please use the grievance centre rather than the
                information channel, because only a grievance receives a ticket number and a
                recorded resolution.
              </p>
              <Button asChild className="mt-6 min-h-11 bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90">
                <Link href="/contact">Contact the team</Link>
              </Button>
            </div>
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
