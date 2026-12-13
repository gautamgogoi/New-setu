"use client";

import * as React from "react";
import { Gift, Info } from "lucide-react";

import { formatDate, formatINR } from "@/lib/format";
import { useCollection } from "@/components/dashboard/field-agent-hooks";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  Pager,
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
} from "@/components/dashboard/shared";
import type { FaIncentive } from "@/components/dashboard/field-agent-types";

export default function IncentivesPage() {
  const [page, setPage] = React.useState(1);
  const [status, setStatus] = React.useState("");

  const query = new URLSearchParams({ per_page: "20", page: String(page) });
  if (status) query.set("approval_status", status);

  const incentives = useCollection<FaIncentive & { summary?: never }>(
    `/field-agent/incentives?${query.toString()}`,
  );

  const rows = incentives.data?.data ?? [];
  const summary = (incentives.data as { summary?: Record<string, string> } | null)?.summary ?? {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Incentive & earnings"
        description="Your onboarding incentives. They are configured and approved by the admin separately from the centre application fee."
        actions={
          <RefreshButton onClick={() => void incentives.reload()} pending={incentives.loading} />
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total incentives" value={formatINR(summary.total ?? 0)} icon={Gift} />
        <StatCard label="Awaiting approval" value={formatINR(summary.pending ?? 0)} />
        <StatCard label="Approved" value={formatINR(summary.approved ?? 0)} />
        <StatCard label="Paid out" value={formatINR(summary.paid ?? 0)} />
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-4 text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <p className="text-muted-foreground">
          The ₹2,000 application fee paid by a centre owner is credited entirely to that
          partner&apos;s Main Wallet. It is never part of your incentives, and your incentives are never
          deducted from it.
        </p>
      </div>

      <SectionCard title="Incentive history" description="Every incentive raised for the centres you onboarded.">
        <div className="mb-4 flex flex-wrap gap-2">
          {[
            { value: "", label: "All" },
            { value: "pending", label: "Pending" },
            { value: "approved", label: "Approved" },
            { value: "paid", label: "Paid" },
            { value: "rejected", label: "Rejected" },
          ].map((option) => (
            <Button
              key={option.value || "all"}
              size="sm"
              variant={status === option.value ? "default" : "outline"}
              onClick={() => {
                setStatus(option.value);
                setPage(1);
              }}
            >
              {option.label}
            </Button>
          ))}
        </div>

        {incentives.error ? (
          <ErrorBanner message={incentives.error} onRetry={() => void incentives.reload()} />
        ) : incentives.loading && rows.length === 0 ? (
          <TableSkeleton cols={4} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No incentives yet"
            description="An incentive is raised for every centre that gets approved."
          />
        ) : (
          <>
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((incentive) => (
                    <TableRow key={incentive.id}>
                      <TableCell>
                        <p className="font-medium">{incentive.incentive_id}</p>
                        <p className="text-xs text-muted-foreground">
                          {incentive.registration_id ?? "—"}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {(incentive.incentive_type ?? "").replace(/_/g, " ")}
                      </TableCell>
                      <TableCell className="font-medium">{formatINR(incentive.amount)}</TableCell>
                      <TableCell>
                        <StatusBadge status={incentive.approval_status} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(incentive.transaction_date ?? incentive.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            <div className="mt-4">
              <Pager
                currentPage={incentives.data?.meta.current_page ?? 1}
                lastPage={incentives.data?.meta.last_page ?? 1}
                total={incentives.data?.meta.total ?? 0}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}
