"use client";

import * as React from "react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { MoneyCell, money } from "@/components/dashboard/master-distributor-ui";
import type { MdTransaction } from "@/components/dashboard/master-distributor-types";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  RefreshButton,
  SearchInput,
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
import { formatDate } from "@/lib/format";

export default function MasterDistributorTransactionsPage() {
  const [search, setSearch] = React.useState("");

  const [rows, setRows] = React.useState<MdTransaction[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await masterDistributor.transactions({ search }));
    } catch (err) {
      setError(errorMessage(err, "Could not load transactions."));
    } finally {
      setLoading(false);
    }
  }, [search]);

  React.useEffect(() => {
    const timer = setTimeout(() => void load(), search ? 350 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  const totals = React.useMemo(() => {
    const list = rows ?? [];
    const sum = (key: keyof MdTransaction) =>
      list.reduce((total, row) => total + Number(row[key] ?? 0), 0).toFixed(2);
    return {
      count: list.length,
      transaction: sum("transaction_amount"),
      eligible: sum("eligible_payout"),
      distributor: sum("distributor_allocation"),
      retailer: sum("retailer_allocation"),
      margin: sum("master_distributor_margin"),
    };
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        description="Every settled transaction in your network with its money split."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Transactions" value={totals.count} />
        <StatCard label="Transaction amount" value={money(totals.transaction)} />
        <StatCard label="Eligible payout" value={money(totals.eligible)} />
        <StatCard label="Remaining margin" value={money(totals.margin)} />
      </div>

      <SectionCard
        title="Transaction ledger"
        description="Maximum payout minus the distributor and retailer allocations equals your remaining margin."
        actions={
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search transactions…"
            id="md-transactions-search"
          />
        }
      >
        {loading && !rows ? (
          <TableSkeleton rows={8} cols={9} />
        ) : (rows?.length ?? 0) === 0 ? (
          <EmptyState
            title="No transactions"
            description="Settled transactions appear here once your network starts selling."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Transaction</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Retail partner</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Eligible payout</TableHead>
                  <TableHead>Distributor</TableHead>
                  <TableHead>Retailer</TableHead>
                  <TableHead>MD margin</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((row) => (
                  <TableRow key={row.transaction_id}>
                    <TableCell className="font-mono text-xs">{row.transaction_id}</TableCell>
                    <TableCell className="text-sm">{row.service ?? "—"}</TableCell>
                    <TableCell className="text-sm">{row.retail_partner ?? "—"}</TableCell>
                    <MoneyCell value={row.transaction_amount} />
                    <MoneyCell value={row.eligible_payout} />
                    <MoneyCell value={row.distributor_allocation} />
                    <MoneyCell value={row.retailer_allocation} />
                    <TableCell className="font-semibold tabular-nums">
                      {money(row.master_distributor_margin)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.payment_status ?? row.commission_status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(row.date)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <SectionCard title="Allocation totals" description="Sum of every allocation in the filtered list.">
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">
              Distributor allocation
            </dt>
            <dd className="text-lg font-semibold tabular-nums">{money(totals.distributor)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">
              Retailer allocation
            </dt>
            <dd className="text-lg font-semibold tabular-nums">{money(totals.retailer)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Eligible payout</dt>
            <dd className="text-lg font-semibold tabular-nums">{money(totals.eligible)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">
              Remaining margin
            </dt>
            <dd className="text-lg font-semibold tabular-nums">{money(totals.margin)}</dd>
          </div>
        </dl>
      </SectionCard>
    </div>
  );
}
