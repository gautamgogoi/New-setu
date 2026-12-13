"use client";

import * as React from "react";
import { BadgeIndianRupee, TrendingUp } from "lucide-react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { SimpleBarChart, TrendAreaChart } from "@/components/dashboard/charts";
import { chartValue, money } from "@/components/dashboard/master-distributor-ui";
import type { MdCommissionSummary } from "@/components/dashboard/master-distributor-types";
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
import { formatDate } from "@/lib/format";

export default function MasterDistributorCommissionPage() {
  const [data, setData] = React.useState<MdCommissionSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await masterDistributor.commissionSummary());
    } catch (err) {
      setError(errorMessage(err, "Could not load the commission summary."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const summary = data?.summary;

  const monthlySeries = React.useMemo(
    () =>
      (data?.monthly ?? []).map((point) => ({
        label: point.label,
        value: chartValue(point.value),
      })),
    [data],
  );

  const serviceSeries = React.useMemo(
    () =>
      (data?.by_service ?? []).slice(0, 8).map((row) => ({
        label: row.label,
        value: chartValue(row.value),
      })),
    [data],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Commission Dashboard"
        description="Commission earned by your network, the commission wallet balance and the monthly trend."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Commission wallet balance"
          value={money(data?.wallet_balance)}
          icon={BadgeIndianRupee}
        />
        <StatCard label="Total commission" value={money(summary?.total)} trend={`${summary?.count ?? 0} entries`} />
        <StatCard label="Pending" value={money(summary?.pending)} />
        <StatCard label="Credited" value={money(summary?.credited)} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Approved" value={money(summary?.approved)} />
        <StatCard label="Reversed" value={money(summary?.reversed)} />
        <StatCard label="Rejected" value={money(summary?.rejected)} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SectionCard
          title="Commission over time"
          description="Commission raised for your master distributor account each month."
        >
          {loading && !data ? (
            <TableSkeleton rows={5} cols={2} />
          ) : monthlySeries.length === 0 ? (
            <EmptyState
              title="No commission data"
              description="Commission appears once transactions settle in your network."
            />
          ) : (
            <TrendAreaChart
              data={monthlySeries.map((point) => ({ label: point.label, value: point.value }))}
              valueKeys={["value"]}
              label="Commission"
              height={260}
            />
          )}
        </SectionCard>

        <SectionCard
          title="Commission by service"
          description="The services that generated the most commission."
        >
          {loading && !data ? (
            <TableSkeleton rows={5} cols={2} />
          ) : serviceSeries.length === 0 ? (
            <EmptyState
              title="No service split yet"
              description="The service wise split appears after the first commission is recorded."
            />
          ) : (
            <SimpleBarChart
              data={serviceSeries.map((point) => ({ label: point.label, value: point.value }))}
              valueKeys={["value"]}
              label="Commission"
              height={260}
            />
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Recent commission entries"
        description="The last ten commission records on your account."
      >
        {loading && !data ? (
          <TableSkeleton rows={6} cols={7} />
        ) : (data?.recent.length ?? 0) === 0 ? (
          <EmptyState
            title="No commission entries"
            description="Commission records appear here as soon as your network sells a service."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Commission no.</TableHead>
                  <TableHead>Application</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Base amount</TableHead>
                  <TableHead>Rate</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.recent.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">{row.commission_no ?? `#${row.id}`}</TableCell>
                    <TableCell className="font-mono text-xs">{row.application_code ?? "—"}</TableCell>
                    <TableCell className="text-sm">{row.service ?? "—"}</TableCell>
                    <TableCell className="tabular-nums">{money(row.base_amount)}</TableCell>
                    <TableCell className="tabular-nums text-sm">{row.rate}</TableCell>
                    <TableCell className="font-semibold tabular-nums">{money(row.amount)}</TableCell>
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

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <TrendingUp className="size-3.5" aria-hidden />
        Commission is recorded only after a transaction settles and is never approved by the master
        distributor themselves.
      </p>
    </div>
  );
}
