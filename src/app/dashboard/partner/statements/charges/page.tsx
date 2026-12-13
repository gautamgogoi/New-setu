"use client";

import PartnerStatement from "@/components/dashboard/partner-statement";

export default function PartnerServiceChargeStatementsPage() {
  return (
    <PartnerStatement
      reportType="service-charges"
      title="Service Charge Statements"
      description="The service charges billed against each service you raised."
      emptyTitle="No service charges in this period"
      emptyDescription="Service charges appear here once you raise an application for a paid service."
    />
  );
}
