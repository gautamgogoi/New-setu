import type { Metadata } from "next";
import { Suspense } from "react";

import { SiteContainer } from "@/components/site/site-container";
import { ResetPasswordForm } from "@/components/site/reset-password-form";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new password for your SetuServe account.",
};

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-[70vh] items-center py-12">
      <SiteContainer>
        <div className="mx-auto w-full max-w-md">
          <Suspense fallback={null}>
            <ResetPasswordForm />
          </Suspense>
        </div>
      </SiteContainer>
    </main>
  );
}
