"use client";

import OnboardingForm from "@/components/dashboard/master-distributor-onboarding-form";

export default function NewDirectPartnerPage() {
  return (
    <OnboardingForm
      applicantType="direct_partner"
      title="Add Direct Retail Partner"
      description="Submit a direct retail partner for approval under your master distributor account."
      requireBusinessName
    />
  );
}
