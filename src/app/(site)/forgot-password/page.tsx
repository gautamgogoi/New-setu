import type { Metadata } from "next";
import { Suspense } from "react";

import { SiteContainer } from "@/components/site/site-container";
import { ForgotPasswordForm } from "@/components/site/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a password reset link for your SetuServe account.",
};

export default function ForgotPasswordPage() {
  return (
    <main className="flex min-h-[70vh] items-center py-12">
      <SiteContainer>
        <div className="mx-auto w-full max-w-md">
          <Suspense fallback={null}>
            <ForgotPasswordForm />
          </Suspense>
        </div>
      </SiteContainer>
    </main>
  );
}
