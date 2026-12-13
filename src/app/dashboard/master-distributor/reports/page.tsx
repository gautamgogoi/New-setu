"use client";

import * as React from "react";
import { BarChart3, FileDown } from "lucide-react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { SimpleBarChart } from "@/components/dashboard/charts";
import { chartValue, money } from "@/components/dashboard/master-distributor-ui";
import type { MdReportsPayload } from "@/components/dashboard/master-distributor-types";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function MasterDistributorReportsPage() {
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [applied, setApplied] = React.useState<{ from: string; to: string }>({ from: "", to: "" });
  const [data, setData] = React.useState<MdReportsPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await masterDistributor.reports({
          date_from: applied.from || undefined,
          date_to: applied.to || undefined,
        }),
      );
    } catch (err) {
      setError(errorMessage(err, "Could not load the reports."));
    } finally {
      setLoading(false);
    }
  }, [applied]);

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
        value: chartValue(point.applications),
      })),
    [data],
  );

  const categorySeries = React.useMemo(
    () =>
      (data?.categories ?? []).map((point) => ({
        label: point.label,
        value: chartValue(point.revenue),
      })),
    [data],
  );

  const applyFilter = () => {
    if (from && to && from > to) {
      setError("The start date cannot be after the end date.");
      return;
    }
    setError(null);
    setApplied({ from, to });
  };

  const clearFilter = () => {
    setFrom("");
    setTo("");
    setApplied({ from: "", to: "" });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Application volume, revenue and commission across your distribution network."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <SectionCard
        title="Report period"
        description="Leave the dates empty to report on the whole network history."
      >
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[200px_200px_auto_auto]">
          <div className="space-y-2">
            <Label htmlFor="md-report-from">From</Label>
            <Input
              id="md-report-from"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="md-report-to">To</Label>
            <Input
              id="md-report-to"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </div>
          <Button onClick={applyFilter}>Apply</Button>
          <Button variant="outline" onClick={clearFilter}>
            Clear
          </Button>
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Applications" value={summary?.applications ?? 0} icon={BarChart3} />
        <StatCard label="Completed" value={summary?.completed ?? 0} />
        <StatCard label="Pending" value={summary?.pending ?? 0} />
        <StatCard label="Network members" value={(summary?.distributors ?? 0) + (summary?.retail_partners ?? 0)} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Service revenue" value={money(summary?.revenue)} />
        <StatCard label="Customer charge" value={money(summary?.customer_charge)} />
        <StatCard label="Commission earned" value={money(summary?.commission)} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SectionCard title="Applications per month" description="Volume raised through the network.">
          {loading && !data ? (
            <TableSkeleton rows={5} cols={2} />
          ) : monthlySeries.length === 0 ? (
            <EmptyState
              title="No application data"
              description="Monthly volume appears once the network starts selling."
            />
          ) : (
            <SimpleBarChart
              data={monthlySeries.map((point) => ({ label: point.label, value: point.value }))}
              valueKeys={["value"]}
              label="Applications"
              height={260}
            />
          )}
        </SectionCard>

        <SectionCard title="Revenue by category" description="Service revenue per service category.">
          {loading && !data ? (
            <TableSkeleton rows={5} cols={2} />
          ) : categorySeries.length === 0 ? (
            <EmptyState
              title="No category revenue"
              description="The category split appears after the first settled application."
            />
          ) : (
            <SimpleBarChart
              data={categorySeries.map((point) => ({ label: point.label, value: point.value }))}
              valueKeys={["value"]}
              label="Revenue"
              height={260}
            />
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Distributor performance"
        description="Applications and revenue handled by each distributor in your network."
      >
        {loading && !data ? (
          <TableSkeleton rows={5} cols={5} />
        ) : (data?.distributors.length ?? 0) === 0 ? (
          <EmptyState
            title="No distributors yet"
            description="Onboard a distributor to start reporting on network performance."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Distributor</TableHead>
                  <TableHead>Applications</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Revenue</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.distributors.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.name ?? "—"}</TableCell>
                    <TableCell className="tabular-nums">{row.applications}</TableCell>
                    <TableCell className="tabular-nums">{row.completed}</TableCell>
                    <TableCell className="tabular-nums">{money(row.revenue)}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <SectionCard
        title="Retail partner performance"
        description="Applications and revenue handled by every retail partner in your network."
      >
        {loading && !data ? (
          <TableSkeleton rows={5} cols={6} />
        ) : (data?.partners.length ?? 0) === 0 ? (
          <EmptyState
            title="No retail partners yet"
            description="Onboard a retail partner to start reporting on network performance."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Retail partner</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Applications</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Revenue</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.partners.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.name ?? "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {row.type?.replace(/_/g, " ") ?? "—"}
                    </TableCell>
                    <TableCell className="tabular-nums">{row.applications}</TableCell>
                    <TableCell className="tabular-nums">{row.completed}</TableCell>
                    <TableCell className="tabular-nums">{money(row.revenue)}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <FileDown className="size-3.5" aria-hidden />
        Every figure on this page is computed from the live application and commission tables of your
        own network.
      </p>
    </div>
  );
}
