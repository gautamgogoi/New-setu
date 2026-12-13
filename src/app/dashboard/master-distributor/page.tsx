"use client";

import * as React from "react";
import {
  Activity,
  BadgeIndianRupee,
  ClipboardList,
  UsersRound,
} from "lucide-react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { chartValue, money } from "@/components/dashboard/master-distributor-ui";
import type { MdDashboardPayload } from "@/components/dashboard/master-distributor-types";
import { SimpleBarChart } from "@/components/dashboard/charts";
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
  useResource,
} from "@/components/dashboard/shared";
import { formatDateTime } from "@/lib/format";

export default function MasterDistributorDashboardPage() {
  const dashboard = useResource<MdDashboardPayload>("/master-distributor/dashboard");

  const payload = dashboard.data;

  const cards = payload?.cards ?? [];

  const applicationsSeries = React.useMemo(
    () =>
      (payload?.charts.applications ?? []).map((point) => ({
        label: point.label,
        value: chartValue(point.value),
      })),
    [payload],
  );

  const commissionSeries = React.useMemo(
    () =>
      (payload?.charts.commission ?? []).map((point) => ({
        label: point.label,
        value: chartValue(point.value),
      })),
    [payload],
  );

  const distributorsSeries = React.useMemo(
    () =>
      (payload?.charts.distributors ?? []).map((point) => ({
        label: point.label,
        value: chartValue(point.value),
      })),
    [payload],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Distributor Dashboard"
        description="Network performance, applications, commission and payouts across your distribution network."
        actions={
          <RefreshButton onClick={() => void dashboard.reload()} pending={dashboard.loading} />
        }
      />

      {dashboard.error ? (
        <ErrorBanner message={dashboard.error} onRetry={() => void dashboard.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {dashboard.loading && cards.length === 0 ? (
          Array.from({ length: 4 }).map((_, index) => (
            <StatCard key={index} label="Loading" value="—" />
          ))
        ) : (
          cards.map((card) => {
            const numeric = Number(card.value);
            const isMoney = /amount|payout|commission|margin|wallet|earn/i.test(
              `${card.key} ${card.label}`,
            );
            return (
              <StatCard
                key={card.key}
                label={card.label}
                value={isMoney && Number.isFinite(numeric) ? money(numeric) : card.value}
                unit={card.unit ?? null}
                icon={
                  card.key.includes("commission")
                    ? BadgeIndianRupee
                    : card.key.includes("application")
                      ? ClipboardList
                      : card.key.includes("distributor") || card.key.includes("partner")
                        ? UsersRound
                        : Activity
                }
              />
            );
          })
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SectionCard
          title="Applications over time"
          description="Applications raised through your network each month."
        >
          {dashboard.loading && applicationsSeries.length === 0 ? (
            <TableSkeleton rows={4} cols={2} />
          ) : applicationsSeries.length === 0 ? (
            <EmptyState
              title="No application data"
              description="Monthly application volume appears once your network starts selling."
            />
          ) : (
            <SimpleBarChart data={applicationsSeries} valueKeys={["value"]} label="Applications" height={260} />
          )}
        </SectionCard>

        <SectionCard
          title="Commission over time"
          description="Commission credited to your commission wallet each month."
        >
          {dashboard.loading && commissionSeries.length === 0 ? (
            <TableSkeleton rows={4} cols={2} />
          ) : commissionSeries.length === 0 ? (
            <EmptyState
              title="No commission data"
              description="Commission appears once transactions settle."
            />
          ) : (
            <SimpleBarChart data={commissionSeries} valueKeys={["value"]} label="Commission" height={260} />
          )}
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title="Network growth"
          description="Distributors added to your network each month."
        >
          {dashboard.loading && distributorsSeries.length === 0 ? (
            <TableSkeleton rows={4} cols={2} />
          ) : distributorsSeries.length === 0 ? (
            <EmptyState
              title="No distributors yet"
              description="Onboard a distributor to start building your network."
            />
          ) : (
            <SimpleBarChart
              data={distributorsSeries}
              valueKeys={["value"]}
              label="Distributors"
              height={240}
            />
          )}
        </SectionCard>

        <SectionCard title="Recent activity" description="Latest events in your network.">
          {dashboard.loading && (payload?.recent_activity.length ?? 0) === 0 ? (
            <TableSkeleton rows={5} cols={2} />
          ) : (payload?.recent_activity.length ?? 0) === 0 ? (
            <EmptyState title="Nothing yet" description="Recent activity will show up here." />
          ) : (
            <ul className="space-y-3">
              {payload?.recent_activity.map((activity, index) => (
                <li key={`${activity.title}-${index}`} className="flex gap-3">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{activity.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {activity.type} · {formatDateTime(activity.at)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Master distributor profile"
        description="The account that owns this network."
      >
        {dashboard.loading && !payload ? (
          <TableSkeleton rows={2} cols={3} />
        ) : payload ? (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Business</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>KYC</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">
                    {payload.master_distributor.business_name ?? payload.master_distributor.name ?? "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {payload.master_distributor.code ?? "—"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {[payload.master_distributor.state, payload.master_distributor.district]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={payload.master_distributor.kyc_status} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={payload.master_distributor.status} />
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableWrap>
        ) : null}
      </SectionCard>
    </div>
  );
}
