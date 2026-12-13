"use client";

import * as React from "react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import type {
  MdKycStatusPayload,
  MdOnboardingApplication,
} from "@/components/dashboard/master-distributor-types";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  TableWrap,
  useResource,
} from "@/components/dashboard/shared";
import { formatDateTime } from "@/lib/format";

export default function MasterDistributorKycPage() {
  const kyc = useResource<MdKycStatusPayload>("/master-distributor/onboarding/kyc-status");

  const summary = kyc.data?.summary;
  const applications: MdOnboardingApplication[] = kyc.data?.applications ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="KYC Verification Status"
        description="Where every onboarding application currently sits in the verification flow."
        actions={<RefreshButton onClick={() => void kyc.reload()} pending={kyc.loading} />}
      />

      {kyc.error ? <ErrorBanner message={kyc.error} onRetry={() => void kyc.reload()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total applications" value={summary?.total ?? 0} />
        <StatCard label="KYC verified" value={summary?.kyc_verified ?? 0} />
        <StatCard label="KYC pending" value={summary?.kyc_pending ?? 0} />
        <StatCard label="Rejected" value={summary?.rejected ?? 0} />
      </div>

      <SectionCard
        title="Verification queue"
        description="Only applications submitted under your master distributor account are shown."
      >
        {kyc.loading && !kyc.data ? (
          <TableSkeleton rows={6} cols={6} />
        ) : applications.length === 0 ? (
          <EmptyState
            title="Nothing to verify"
            description="Applications appear here as soon as they are submitted."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Applicant</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>KYC status</TableHead>
                  <TableHead>Approval</TableHead>
                  <TableHead>Submitted</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {applications.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">{row.reference_no}</TableCell>
                    <TableCell className="font-medium">
                      {row.business_name ?? row.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-sm">
                      {row.applicant_type === "direct_partner"
                        ? "Direct retail partner"
                        : "Distributor"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.kyc_status} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.approval_status ?? row.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDateTime(row.submitted_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>
    </div>
  );
}
