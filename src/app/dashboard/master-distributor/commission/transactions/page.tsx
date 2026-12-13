"use client";

import * as React from "react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { money } from "@/components/dashboard/master-distributor-ui";
import type { MdCommissionTransaction } from "@/components/dashboard/master-distributor-types";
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
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";

const STATUS_FILTERS = [
  { label: "All", value: "" },
  { label: "Pending", value: "PENDING" },
  { label: "Approved", value: "APPROVED" },
  { label: "Credited", value: "CREDITED" },
  { label: "Reversed", value: "REVERSED" },
  { label: "Rejected", value: "REJECTED" },
];

export default function MasterDistributorCommissionTransactionsPage() {
  const [status, setStatus] = React.useState("");
  const [rows, setRows] = React.useState<MdCommissionTransaction[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await masterDistributor.commissionTransactions({ status }));
    } catch (err) {
      setError(errorMessage(err, "Could not load the commission transactions."));
    } finally {
      setLoading(false);
    }
  }, [status]);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const totals = React.useMemo(() => {
    const list = rows ?? [];
    const sum = (key: keyof MdCommissionTransaction) =>
      list.reduce((total, row) => total + Number(row[key] ?? 0), 0).toFixed(2);
    return { count: list.length, base: sum("base_amount"), amount: sum("amount") };
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Commission Transactions"
        description="Every commission entry raised on your master distributor account."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Entries" value={totals.count} />
        <StatCard label="Base amount" value={money(totals.base)} />
        <StatCard label="Commission amount" value={money(totals.amount)} />
      </div>

      <SectionCard
        title="Commission ledger"
        description="Filter by the status the commission currently sits in."
        actions={
          <div className="flex flex-wrap gap-2">
            {STATUS_FILTERS.map((filter) => (
              <Button
                key={filter.value || "all"}
                size="sm"
                variant={status === filter.value ? "default" : "outline"}
                onClick={() => setStatus(filter.value)}
              >
                {filter.label}
              </Button>
            ))}
          </div>
        }
      >
        {loading && !rows ? (
          <TableSkeleton rows={8} cols={7} />
        ) : (rows?.length ?? 0) === 0 ? (
          <EmptyState
            title="No commission transactions"
            description="Commission records appear here once a transaction settles in your network."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Commission no.</TableHead>
                  <TableHead>Application</TableHead>
                  <TableHead>Base amount</TableHead>
                  <TableHead>Rate</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Basis</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">{row.commission_no ?? `#${row.id}`}</TableCell>
                    <TableCell className="font-mono text-xs">{row.application_code ?? "—"}</TableCell>
                    <TableCell className="tabular-nums">{money(row.base_amount)}</TableCell>
                    <TableCell className="tabular-nums text-sm">{row.rate}</TableCell>
                    <TableCell className="font-semibold tabular-nums">{money(row.amount)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {row.basis?.replace(/_/g, " ") ?? "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(row.date)}</TableCell>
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
