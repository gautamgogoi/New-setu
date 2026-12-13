import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHero, SectionHeading, SiteContainer, SiteSection } from "@/components/site/site-container";
import { PartnerRegistrationForm } from "@/components/site/partner-forms";

export const metadata: Metadata = {
  title: "Partner Registration",
  description:
    "Register your service centre on SetuServe and create your partner login in one step.",
};

export default function PartnerRegistrationPage() {
  return (
    <>
      <PageHero
        eyebrow="Partner registration"
        title="Create your partner account and centre profile"
        description="Create your login and register your centre in a single form. Our team verifies the details and activates your partner profile."
      >
        <Button
          asChild
          variant="outline"
          className="min-h-11 border-brand-navy-foreground/40 bg-transparent text-brand-navy-foreground hover:bg-brand-navy-foreground/10 hover:text-brand-navy-foreground"
        >
          <Link href="/login">Already registered? Sign in</Link>
        </Button>
      </PageHero>

      <SiteSection>
        <SiteContainer>
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SectionHeading
                eyebrow="One form"
                title="What you will need"
                description="Keep these details handy — you can complete registration in a couple of minutes."
              />
              <ul className="mt-6 space-y-3 text-sm text-muted-foreground">
                {[
                  "Your name, mobile number and email address",
                  "Centre / business name and the type of centre",
                  "State, district, PIN code and full address",
                  "A password of at least 8 characters for your login",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-orange" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-7">
              <PartnerRegistrationForm
                title="Partner registration"
                description="Create your login and register your centre details."
                submitLabel="Create account & register centre"
                includeAccount
              />
            </div>
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
