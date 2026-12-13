import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { CounterArtwork } from "@/components/site/graphics";
import { RegisterForm } from "@/components/site/register-form";

export const metadata: Metadata = {
  title: "Register",
  description: "Create your SetuServe partner account and start managing services online.",
};

export default function RegisterPage() {
  return (
    <>
      <PageHero
        eyebrow="Registration"
        title="Create your SetuServe account"
        description="One account for applications, wallet, commission and payouts."
      />

      <SiteSection>
        <SiteContainer>
          <div className="grid items-start gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-24">
                <CounterArtwork className="w-full drop-shadow-xl" />
                <h2 className="mt-8 text-xl font-semibold tracking-tight">
                  Start serving customers from your centre
                </h2>
                <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
                  {[
                    "Create your account in a few minutes",
                    "Our team verifies and activates your centre",
                    "Applications near you start reaching your dashboard",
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
              </div>
            </div>
            <div className="lg:col-span-7">
              <div className="mx-auto w-full max-w-lg rounded-2xl border border-border bg-white p-6 sm:p-8 card-elevated">
                <RegisterForm />
                <div className="mt-6 rounded-xl border border-border bg-brand-surface p-5 text-sm text-muted-foreground">
                  <p className="font-medium text-foreground">Already have an account?</p>
                  <p className="mt-1">Sign in to your partner dashboard.</p>
                  <Button asChild variant="outline" className="mt-4 min-h-11 w-full">
                    <Link href="/login">Partner Login</Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </SiteContainer>
      </SiteSection>
    </>
  );
}
