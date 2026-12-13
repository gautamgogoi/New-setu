import type { Metadata } from "next";
import Link from "next/link";

import { SiteContainer } from "@/components/site/site-container";
import { LoginForm } from "@/components/site/partner-forms";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your SetuServe account.",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-[70vh] items-center py-12">
      <SiteContainer>
        <div className="mx-auto w-full max-w-md">
          <LoginForm />
          <p className="mt-5 text-center text-sm text-muted-foreground">
            Not registered yet?{" "}
            <Link
              href="/partner-registration"
              className="font-medium text-brand-blue underline-offset-4 hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </SiteContainer>
    </main>
  );
}
