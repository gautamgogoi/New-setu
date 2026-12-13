"use client";

import * as React from "react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { MoneyCell } from "@/components/dashboard/master-distributor-ui";
import type { MdApplication } from "@/components/dashboard/master-distributor-types";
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

export default function MasterDistributorApplicationsPage() {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");

  const [rows, setRows] = React.useState<MdApplication[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(
        await masterDistributor.applications({
          search,
          status,
          date_from: dateFrom,
          date_to: dateTo,
        }),
      );
    } catch (err) {
      setError(errorMessage(err, "Could not load applications."));
    } finally {
      setLoading(false);
    }
  }, [search, status, dateFrom, dateTo]);

  React.useEffect(() => {
    const timer = setTimeout(() => void load(), search ? 350 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  const totals = React.useMemo(() => {
    const list = rows ?? [];
    const customerCharge = list.reduce((sum, row) => sum + Number(row.customer_charge ?? 0), 0);
    const serviceCharge = list.reduce((sum, row) => sum + Number(row.service_charge ?? 0), 0);
    return {
      total: list.length,
      customerCharge: customerCharge.toFixed(2),
      serviceCharge: serviceCharge.toFixed(2),
      spread: (customerCharge - serviceCharge).toFixed(2),
    };
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        description="Every application raised by your distributors and direct retail partners."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Applications" value={totals.total} />
        <StatCard label="Customer charge" value={totals.customerCharge} />
        <StatCard label="Service charge" value={totals.serviceCharge} />
        <StatCard label="Total spread" value={totals.spread} />
      </div>

      <SectionCard
        title="Application list"
        description="Filter by status or date range to narrow the list."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="completed">Completed</option>
            </select>
            <input
              type="date"
              aria-label="From date"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
              className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="date"
              aria-label="To date"
              value={dateTo}
              onChange={(event) => setDateTo(event.target.value)}
              className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            />
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search applications…"
              id="md-applications-search"
            />
          </div>
        }
      >
        {loading && !rows ? (
          <TableSkeleton rows={8} cols={8} />
        ) : (rows?.length ?? 0) === 0 ? (
          <EmptyState
            title="No applications"
            description="Applications raised through your network appear here."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Application</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Partner</TableHead>
                  <TableHead>Distributor</TableHead>
                  <TableHead>Customer charge</TableHead>
                  <TableHead>Service charge</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">
                      {row.application_code ?? `#${row.id}`}
                    </TableCell>
                    <TableCell className="text-sm">{row.customer_name ?? "—"}</TableCell>
                    <TableCell className="text-sm">{row.service ?? "—"}</TableCell>
                    <TableCell className="text-sm">{row.partner ?? "—"}</TableCell>
                    <TableCell className="text-sm">{row.distributor ?? "—"}</TableCell>
                    <MoneyCell value={row.customer_charge} />
                    <MoneyCell value={row.service_charge} />
                    <TableCell>
                      <StatusBadge status={row.commission_status} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(row.application_date)}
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
