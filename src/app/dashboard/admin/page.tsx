"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  CheckCircle2,
  ClipboardList,
  FileStack,
  IndianRupee,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { api, qs } from "@/lib/api";
import { formatDateTime, formatNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CardSkeleton,
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  SectionCard,
  StatCard,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableWrap,
  useResource,
} from "@/components/dashboard/shared";
import { StatusDonutChart, TrendAreaChart } from "@/components/dashboard/charts";
import type {
  Application,
  ChartsPayload,
  DashboardPayload,
  Paginated,
  Partner,
  RangeKey,
  TrendValue,
} from "@/components/dashboard/types";

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "daily", label: "Daily" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "yearly", label: "Yearly" },
];

function trendText(trend: TrendValue | undefined): string | null {
  if (trend === null || trend === undefined) return null;
  if (typeof trend === "number") return `${trend >= 0 ? "▲" : "▼"} ${Math.abs(trend)}`;
  if (typeof trend === "string") return trend;
  if (typeof trend === "object") {
    const value = trend.value;
    const direction = trend.direction;
    const base =
      typeof value === "number" ? `${Math.abs(value)}` : value ? String(value) : trend.label ?? "";
    if (!base) return trend.label ?? null;
    const arrow = direction === "down" ? "▼" : direction === "up" ? "▲" : "";
    return `${arrow} ${base}`.trim();
  }
  return null;
}

function countOf(value: unknown): number {
  if (typeof value === "number") return value;
  if (Array.isArray(value)) return value.length;
  return 0;
}

export default function AdminOverviewPage() {
  const router = useRouter();
  const [range, setRange] = React.useState<RangeKey>("monthly");

  const dashboard = useResource<DashboardPayload>("/dashboard");
  const charts = useResource<ChartsPayload>(`/dashboard/charts${qs({ range })}`);
  const pendingPartners = useResource<Paginated<Partner>>("/partners?status=PENDING&per_page=5");
  const newApplications = useResource<Paginated<Application>>("/applications?status=NEW&per_page=5");

  const [busyId, setBusyId] = React.useState<string | null>(null);

  const act = async (id: number, action: "approve" | "reject") => {
    setBusyId(`${action}-${id}`);
    try {
      await api(`/partners/${id}/${action}`, { method: "POST", body: { remarks: "" } });
      toast.success(`Partner ${action === "approve" ? "approved" : "rejected"}`);
      await Promise.all([pendingPartners.reload(), dashboard.reload()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  };

  const moveApplication = async (id: number, status: string) => {
    setBusyId(`app-${id}`);
    try {
      await api(`/applications/${id}/status`, { method: "POST", body: { status } });
      toast.success(`Application moved to ${status.replace(/_/g, " ")}`);
      await Promise.all([newApplications.reload(), dashboard.reload()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  };

  const cards = dashboard.data?.cards ?? [];
  const pending = dashboard.data?.pending_approvals ?? {};
  const activity = dashboard.data?.recent_activity ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Platform performance across partners, applications and revenue."
        actions={
          <Button variant="outline" onClick={() => void dashboard.reload()} disabled={dashboard.loading}>
            Refresh
          </Button>
        }
      />

      {dashboard.error ? <ErrorBanner message={dashboard.error} onRetry={() => void dashboard.reload()} /> : null}

      {dashboard.loading && cards.length === 0 ? (
        <CardSkeleton />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.length === 0 ? (
            <div className="sm:col-span-2 xl:col-span-4">
              <EmptyState title="No metrics yet" description="Statistics will appear once activity begins." />
            </div>
          ) : (
            cards.map((card) => (
              <StatCard
                key={card.key}
                label={card.label}
                value={formatNumber(card.value)}
                unit={card.unit ?? null}
                trend={trendText(card.trend)}
                icon={card.key?.includes("partner") ? Users : card.key?.includes("revenue") || card.key?.includes("amount") ? IndianRupee : card.key?.includes("application") ? ClipboardList : card.key?.includes("service") ? FileStack : Activity}
              />
            ))
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title="Applications & revenue"
          description="Volume and collected value over time."
          actions={
            <Tabs value={range} onValueChange={(v) => setRange(v as RangeKey)}>
              <TabsList>
                {RANGES.map((r) => (
                  <TabsTrigger key={r.key} value={r.key}>
                    {r.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          }
        >
          {charts.loading ? (
            <LoadingBlock label="Loading charts…" />
          ) : charts.error ? (
            <ErrorBanner message={charts.error} onRetry={() => void charts.reload()} />
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div>
                <p className="mb-2 text-sm font-medium">Applications</p>
                <TrendAreaChart
                  data={charts.data?.applications ?? dashboard.data?.charts?.applications}
                  label="Applications"
                  valueKeys={["applications", "count", "value"]}
                />
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">Revenue</p>
                <TrendAreaChart
                  data={charts.data?.revenue ?? dashboard.data?.charts?.revenue}
                  label="Revenue"
                  valueKeys={["revenue", "amount", "value"]}
                />
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Application status" description="Distribution by current status.">
          {charts.loading ? (
            <LoadingBlock label="Loading chart…" />
          ) : (
            <StatusDonutChart
              data={
                charts.data?.status_distribution ?? dashboard.data?.charts?.status_distribution
              }
            />
          )}
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SectionCard
          title="Pending approvals"
          description="Partners, applications, commissions, payouts and tickets awaiting action."
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {(
              [
                ["Partners", countOf(pending.partners)],
                ["Applications", countOf(pending.applications)],
                ["Commission", countOf(pending.commission)],
                ["Payouts", countOf(pending.payouts)],
                ["Tickets", countOf(pending.tickets)],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-lg border bg-brand-surface p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-lg font-semibold">{formatNumber(value)}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <p className="mb-2 text-sm font-medium">Partner approvals</p>
              {pendingPartners.loading ? (
                <LoadingBlock label="Loading partners…" />
              ) : (pendingPartners.data?.data?.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">No partners are pending approval.</p>
              ) : (
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Partner</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingPartners.data?.data.map((partner) => (
                        <TableRow key={partner.id}>
                          <TableCell className="font-medium">
                            {partner.business_name ?? partner.partner_code}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {[partner.state, partner.district].filter(Boolean).join(", ") || "—"}
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                disabled={busyId === `approve-${partner.id}`}
                                onClick={() => void act(partner.id, "approve")}
                              >
                                {busyId === `approve-${partner.id}` ? "Working…" : "Approve"}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === `reject-${partner.id}`}
                                onClick={() => void act(partner.id, "reject")}
                              >
                                {busyId === `reject-${partner.id}` ? "Working…" : "Reject"}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableWrap>
              )}
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">New applications</p>
              {newApplications.loading ? (
                <LoadingBlock label="Loading applications…" />
              ) : (newApplications.data?.data?.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">No new applications to review.</p>
              ) : (
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Application</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {newApplications.data?.data.map((app) => (
                        <TableRow key={app.id}>
                          <TableCell className="font-medium">{app.application_code ?? `#${app.id}`}</TableCell>
                          <TableCell>
                            <StatusBadge status={app.status} />
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                disabled={busyId === `app-${app.id}`}
                                onClick={() => void moveApplication(app.id, "UNDER_REVIEW")}
                              >
                                {busyId === `app-${app.id}` ? "Working…" : "Start review"}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => router.push("/dashboard/admin/applications")}
                              >
                                Open
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableWrap>
              )}
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Recent activity" description="Latest events across the platform.">
          {dashboard.loading && activity.length === 0 ? (
            <LoadingBlock label="Loading activity…" />
          ) : activity.length === 0 ? (
            <EmptyState title="No recent activity" description="Events will be listed here." />
          ) : (
            <ul className="space-y-3">
              {activity.map((item, index) => (
                <li key={String(item.id ?? index)} className="flex gap-3">
                  <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-brand-surface">
                    <CheckCircle2 className="size-4 text-brand-blue" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{item.title ?? item.type ?? "Update"}</p>
                    {item.description ? (
                      <p className="truncate text-sm text-muted-foreground">{item.description}</p>
                    ) : null}
                    <p className="text-xs text-muted-foreground">{formatDateTime(item.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick links</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => router.push("/dashboard/admin/partners")}>
            <Users className="size-4" aria-hidden />
            Manage partners
          </Button>
          <Button variant="outline" onClick={() => router.push("/dashboard/admin/applications")}>
            <ClipboardList className="size-4" aria-hidden />
            Review applications
          </Button>
          <Button variant="outline" onClick={() => router.push("/dashboard/admin/form-builder")}>
            <FileStack className="size-4" aria-hidden />
            Form builder
          </Button>
          <Badge variant="outline">Range: {range}</Badge>
        </CardContent>
      </Card>
    </div>
  );
}
