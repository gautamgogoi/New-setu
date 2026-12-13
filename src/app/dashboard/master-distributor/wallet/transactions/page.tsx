"use client";

import * as React from "react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { MoneyCell } from "@/components/dashboard/master-distributor-ui";
import type { MdWalletTransaction } from "@/components/dashboard/master-distributor-types";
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

export default function MasterDistributorWalletTransactionsPage() {
  const [rows, setRows] = React.useState<MdWalletTransaction[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await masterDistributor.walletTransactions());
    } catch (err) {
      setError(errorMessage(err, "Could not load the wallet transactions."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const totals = React.useMemo(() => {
    const list = rows ?? [];
    const credit = list
      .filter((row) => (row.direction ?? "").toLowerCase() === "credit")
      .reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
    const debit = list
      .filter((row) => (row.direction ?? "").toLowerCase() === "debit")
      .reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
    return { credit: credit.toFixed(2), debit: debit.toFixed(2), count: list.length };
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wallet Transactions"
        description="Every credit and debit posted to your master distributor wallet."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Transactions" value={totals.count} />
        <StatCard label="Total credited" value={totals.credit} />
        <StatCard label="Total debited" value={totals.debit} />
      </div>

      <SectionCard title="Ledger" description="Newest entries first.">
        {loading && !rows ? (
          <TableSkeleton rows={8} cols={6} />
        ) : (rows?.length ?? 0) === 0 ? (
          <EmptyState
            title="No wallet transactions"
            description="Wallet activity appears here as soon as money moves."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Transaction no.</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Direction</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Balance after</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">
                      {row.transaction_no ?? `#${row.id}`}
                    </TableCell>
                    <TableCell className="text-sm">{row.type ?? "—"}</TableCell>
                    <TableCell className="text-sm capitalize">{row.direction ?? "—"}</TableCell>
                    <MoneyCell value={row.amount} />
                    <MoneyCell value={row.balance_after} />
                    <TableCell className="text-sm text-muted-foreground">
                      {row.description ?? "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDateTime(row.date)}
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
