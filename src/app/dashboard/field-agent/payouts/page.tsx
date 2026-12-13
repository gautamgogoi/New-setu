"use client";

import * as React from "react";
import { HandCoins } from "lucide-react";

import { formatDate, formatINR } from "@/lib/format";
import { useCollection } from "@/components/dashboard/field-agent-hooks";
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
import type { FaPayout } from "@/components/dashboard/field-agent-types";

export default function PayoutsPage() {
  const [page, setPage] = React.useState(1);

  const payouts = useCollection<FaPayout>(`/field-agent/payouts?per_page=20&page=${page}`);
  const rows = payouts.data?.data ?? [];

  const totalPaid = rows
    .filter((row) => (row.status ?? "").toLowerCase() === "paid")
    .reduce((sum, row) => sum + Number(row.amount ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payout history"
        description="Every payout of your approved incentives, with the mode and the bank reference."
        actions={
          <RefreshButton onClick={() => void payouts.reload()} pending={payouts.loading} />
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total payouts" value={payouts.data?.meta.total ?? 0} icon={HandCoins} />
        <StatCard label="Paid on this page" value={formatINR(totalPaid)} />
        <StatCard
          label="Pending"
          value={
            rows.filter((row) => (row.status ?? "").toLowerCase() !== "paid").length
          }
        />
      </div>

      <SectionCard title="Payouts" description="Newest first.">
        {payouts.error ? (
          <ErrorBanner message={payouts.error} onRetry={() => void payouts.reload()} />
        ) : payouts.loading && rows.length === 0 ? (
          <TableSkeleton cols={4} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No payouts yet"
            description="Payouts appear here once the admin releases your approved incentives."
          />
        ) : (
          <>
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Transaction</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((payout) => (
                    <TableRow key={payout.id}>
                      <TableCell>
                        <p className="font-medium">{payout.payout_id}</p>
                        <p className="text-xs text-muted-foreground">
                          {payout.agent_code ?? "—"}
                        </p>
                      </TableCell>
                      <TableCell className="font-medium">{formatINR(payout.amount)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {(payout.payment_mode ?? "—").replace(/_/g, " ")}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground break-all">
                        {payout.transaction_reference ?? "—"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(payout.payment_date ?? payout.created_at)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={payout.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            <div className="mt-4">
              <Pager
                currentPage={payouts.data?.meta.current_page ?? 1}
                lastPage={payouts.data?.meta.last_page ?? 1}
                total={payouts.data?.meta.total ?? 0}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}
