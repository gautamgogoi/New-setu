"use client";

import OnboardingForm from "@/components/dashboard/master-distributor-onboarding-form";

export default function NewDistributorPage() {
  return (
    <OnboardingForm
      applicantType="distributor"
      title="Add Distributor"
      description="Submit a distributor for approval under your master distributor account."
      requireBusinessName={false}
    />
  );
}
