"use client";

import * as React from "react";
import { BarChart3, Route, TrendingUp, UsersRound } from "lucide-react";

import { formatINR } from "@/lib/format";
import { useEnvelope } from "@/components/dashboard/field-agent-hooks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableWrap,
} from "@/components/dashboard/shared";
import type { FaPerformance } from "@/components/dashboard/field-agent-types";

export default function PerformancePage() {
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");

  const query = new URLSearchParams();
  if (from) query.set("date_from", from);
  if (to) query.set("date_to", to);

  const performance = useEnvelope<FaPerformance>(
    `/field-agent/performance${query.toString() ? `?${query.toString()}` : ""}`,
  );

  const metrics = performance.data?.metrics;
  const daily = performance.data?.daily ?? [];

  const dailyRows = daily.slice(-14).reverse();

  return (
    <div className="space-y-6">
      <PageHeader
        title="My performance"
        description="How your onboarding and field activity is trending."
        actions={
          <RefreshButton onClick={() => void performance.reload()} pending={performance.loading} />
        }
      />

      <Card>
        <CardHeader className="px-4 sm:px-6">
          <CardTitle className="text-base">Reporting period</CardTitle>
          <CardDescription>
            {performance.data?.period
              ? `${performance.data.period.from} to ${performance.data.period.to}`
              : "Defaults to the current month."}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 px-4 sm:grid-cols-3 sm:px-6">
          <div className="flex flex-col gap-2">
            <label htmlFor="perf_from" className="text-sm font-medium">
              From
            </label>
            <Input
              id="perf_from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-11 text-base"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="perf_to" className="text-sm font-medium">
              To
            </label>
            <Input
              id="perf_to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-11 text-base"
            />
          </div>
          <div className="flex items-end">
            <Button
              variant="outline"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
            >
              Reset to this month
            </Button>
          </div>
        </CardContent>
      </Card>

      {performance.error ? (
        <ErrorBanner message={performance.error} onRetry={() => void performance.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Onboardings"
          value={metrics?.total_centre_onboardings ?? "—"}
          icon={BarChart3}
        />
        <StatCard
          label="Approved centres"
          value={metrics?.total_approved_centres ?? "—"}
          icon={TrendingUp}
          trend={`${metrics?.approval_conversion_rate ?? 0}% conversion`}
        />
        <StatCard label="Centre visits" value={metrics?.daily_centre_visits ?? "—"} icon={Route} />
        <StatCard
          label="Leads generated"
          value={metrics?.leads_generated ?? "—"}
          icon={UsersRound}
          trend={`${metrics?.approved_leads ?? 0} approved`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Follow-ups completed" value={metrics?.followups_completed ?? "—"} />
        <StatCard label="Incentives earned" value={formatINR(metrics?.incentives_earned ?? 0)} />
        <StatCard label="Approval conversion" value={`${metrics?.approval_conversion_rate ?? 0}%`} />
      </div>

      <SectionCard title="Daily activity" description="The last 14 days in the selected period.">
        {performance.loading && !performance.data ? (
          <LoadingBlock label="Loading your performance…" />
        ) : dailyRows.length === 0 ? (
          <EmptyState
            title="No activity in this period"
            description="Pick a wider period or record a visit to see activity here."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Onboardings</TableHead>
                  <TableHead>Visits</TableHead>
                  <TableHead>Leads</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dailyRows.map((row, index) => (
                  <TableRow key={String(row.date ?? index)}>
                    <TableCell className="text-sm">{String(row.date ?? row.label ?? "—")}</TableCell>
                    <TableCell className="text-sm">
                      {String(row.onboardings ?? row.centres ?? 0)}
                    </TableCell>
                    <TableCell className="text-sm">{String(row.visits ?? 0)}</TableCell>
                    <TableCell className="text-sm">{String(row.leads ?? 0)}</TableCell>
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
