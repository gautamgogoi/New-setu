"use client";

import * as React from "react";
import { Landmark, ShieldCheck } from "lucide-react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { DetailList } from "@/components/dashboard/master-distributor-ui";
import type { MdKycStatusPayload, MdMasterProfile } from "@/components/dashboard/master-distributor-types";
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
  errorMessage,
} from "@/components/dashboard/shared";
import { formatDateTime } from "@/lib/format";

export default function MasterDistributorKycDetailsPage() {
  const [profile, setProfile] = React.useState<MdMasterProfile | null>(null);
  const [kyc, setKyc] = React.useState<MdKycStatusPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileData, kycData] = await Promise.all([
        masterDistributor.profile(),
        masterDistributor.kycStatus(),
      ]);
      setProfile(profileData);
      setKyc(kycData);
    } catch (err) {
      setError(errorMessage(err, "Could not load the KYC and bank details."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const summary = kyc?.summary;
  const applications = kyc?.applications ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="KYC & Bank Details"
        description="The verification state of your own master distributor account and of your network."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="KYC status" value={profile?.kyc_status ?? "Not configured"} icon={ShieldCheck} />
        <StatCard label="Bank status" value={profile?.bank_status ?? "Not configured"} icon={Landmark} />
        <StatCard label="Network applications" value={summary?.total ?? 0} />
        <StatCard label="KYC verified" value={summary?.kyc_verified ?? 0} />
      </div>

      <SectionCard
        title="Your verification state"
        description="KYC and bank verification are carried out by the admin team."
      >
        {loading && !profile ? (
          <TableSkeleton rows={2} cols={3} />
        ) : profile ? (
          <DetailList
            items={[
              { label: "Master distributor code", value: profile.code ?? "—" },
              { label: "KYC status", value: <StatusBadge status={profile.kyc_status} /> },
              { label: "Bank status", value: <StatusBadge status={profile.bank_status} /> },
              { label: "Account status", value: <StatusBadge status={profile.status} /> },
              { label: "Bank name", value: profile.bank_name ?? "Not configured" },
              { label: "Account number", value: profile.bank_account_number ?? "Not configured" },
              { label: "IFSC", value: profile.bank_ifsc ?? "Not configured" },
              { label: "Registered on", value: profile.registered_on ?? "—" },
            ]}
          />
        ) : (
          <EmptyState
            title="No verification record"
            description="The KYC and bank state appears here once the admin has verified your account."
          />
        )}
      </SectionCard>

      <SectionCard
        title="Network KYC queue"
        description="The KYC state of every onboarding application submitted under your account."
      >
        {loading && !kyc ? (
          <TableSkeleton rows={6} cols={6} />
        ) : applications.length === 0 ? (
          <EmptyState
            title="No applications"
            description="Onboarding applications appear here as soon as they are submitted."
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
