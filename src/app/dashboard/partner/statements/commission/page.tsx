"use client";

import PartnerStatement from "@/components/dashboard/partner-statement";

export default function PartnerCommissionStatementsPage() {
  return (
    <PartnerStatement
      reportType="commission"
      title="Commission Statements"
      description="The commission earned on each service you raised."
      emptyTitle="No commission in this period"
      emptyDescription="Commission entries appear here once your applications complete their billing cycle."
    />
  );
}
