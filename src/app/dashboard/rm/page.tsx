"use client";

import * as React from "react";
import { CalendarClock } from "lucide-react";

import { api, type Paginated } from "@/lib/api";
import { formatDateTime, formatINR } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  RefreshButton,
  SectionCard,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  TableWrap,
  useQueryParam,
  useResource,
} from "@/components/dashboard/shared";
import { ApplicationDetail, APPLICATION_STATUSES } from "@/components/dashboard/application-detail";
import type { Application } from "@/components/dashboard/types";

type QueuePayload =
  | Application[]
  | { data: Application[] }
  | Partial<Record<string, Application[]>>
  | Record<string, unknown>;

function normalizeQueue(payload: QueuePayload | null): Record<string, Application[]> {
  if (!payload) return {};

  if (Array.isArray(payload)) {
    // Flat list response: group individual applications by their status.
    return payload.reduce<Record<string, Application[]>>((acc, app) => {
      const key = app.status ?? "NEW";
      acc[key] = [...(acc[key] ?? []), app];
      return acc;
    }, {});
  }

  if ("data" in payload && Array.isArray(payload.data)) {
    return normalizeQueue(payload.data);
  }

  // The Laravel queue endpoint returns:
  // { queue: [{ status, count, applications: [...] }] }.
  const queue = (payload as { queue?: unknown }).queue;
  if (Array.isArray(queue)) {
    return queue.reduce<Record<string, Application[]>>((acc, item) => {
      if (!item || typeof item !== "object") return acc;
      const group = item as { status?: unknown; applications?: unknown };
      if (typeof group.status === "string" && Array.isArray(group.applications)) {
        acc[group.status] = group.applications as Application[];
      }
      return acc;
    }, {});
  }

  // Also support an already-grouped object response for backwards compatibility.
  const grouped: Record<string, Application[]> = {};
  Object.entries(payload).forEach(([key, value]) => {
    if (Array.isArray(value)) grouped[key] = value as Application[];
  });
  return grouped;
}

export default function RmDashboardPage() {
  const queue = useResource<QueuePayload>("/applications/queue");
  const [selected, setSelected] = React.useState<number | null>(null);
  const [filter, setFilter] = React.useState("ALL");
  const initialTab = useQueryParam("tab");
  const [tab, setTab] = React.useState(initialTab === "disbursements" ? "disbursements" : "queue");

  const grouped = normalizeQueue(queue.data);
  const statuses = Object.keys(grouped).sort();
  const visibleStatuses = filter === "ALL" ? statuses : statuses.filter((s) => s === filter);
  const total = Object.values(grouped).reduce((sum, list) => sum + list.length, 0);

  const disbursementApps = Object.values(grouped)
    .flat()
    .filter((app) => ["APPROVED", "DISBURSED", "IN_PROCESS"].includes(app.status ?? ""));

  const followUps = Object.values(grouped)
    .flat()
    .filter((app) => ["UNDER_REVIEW", "DOCUMENT_REQUIRED", "IN_PROCESS"].includes(app.status ?? ""));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Application queue"
        description="Applications assigned to you, grouped by workflow status."
        actions={<RefreshButton onClick={() => void queue.reload()} pending={queue.loading} />}
      />

      {queue.error ? (
        <ErrorBanner message={queue.error} onRetry={() => void queue.reload()} />
      ) : null}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="queue">Application queue</TabsTrigger>
          <TabsTrigger value="disbursements">Disbursements</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "disbursements" ? (
        <SectionCard
          title="Disbursements"
          description="Approved applications awaiting or holding a loan disbursement."
        >
          {queue.loading && disbursementApps.length === 0 ? (
            <TableSkeleton cols={4} />
          ) : disbursementApps.length === 0 ? (
            <EmptyState title="No disbursements pending" description="Approved applications appear here." />
          ) : (
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Application</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {disbursementApps.map((app) => (
                    <TableRow key={app.id}>
                      <TableCell className="font-mono text-xs">
                        {app.application_code ?? `#${app.id}`}
                      </TableCell>
                      <TableCell>{app.customer?.name ?? app.customer_name ?? "—"}</TableCell>
                      <TableCell>{formatINR(app.loan_amount ?? 0)}</TableCell>
                      <TableCell>
                        <StatusBadge status={app.status} />
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          <Button size="sm" variant="outline" onClick={() => setSelected(app.id)}>
                            Capture
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
          )}
        </SectionCard>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {statuses.map((status) => (
            <Badge key={status} variant="outline" className="px-3 py-1">
              {status.replace(/_/g, " ")}: {grouped[status]?.length ?? 0}
            </Badge>
          ))}
        </div>
        <div className="w-full sm:w-56">
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger aria-label="Filter queue by status" className="h-11 w-full">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              {APPLICATION_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-3">
          {queue.loading && total === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <TableSkeleton rows={5} cols={4} />
              </CardContent>
            </Card>
          ) : total === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <EmptyState
                  title="Queue is empty"
                  description="Applications assigned to you will appear here."
                />
              </CardContent>
            </Card>
          ) : (
            visibleStatuses.map((status) => (
              <SectionCard
                key={status}
                title={status.replace(/_/g, " ")}
                description={`${grouped[status]?.length ?? 0} application(s)`}
              >
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Application</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Updated</TableHead>
                        <TableHead className="text-right">Review</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {grouped[status]?.map((app) => (
                        <TableRow key={app.id}>
                          <TableCell className="font-mono text-xs">
                            {app.application_code ?? `#${app.id}`}
                          </TableCell>
                          <TableCell>{app.customer?.name ?? app.customer_name ?? "—"}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDateTime(app.updated_at ?? app.created_at)}
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end">
                              <Button
                                size="sm"
                                variant={selected === app.id ? "default" : "outline"}
                                onClick={() => setSelected(app.id)}
                              >
                                Review
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableWrap>
              </SectionCard>
            ))
          )}
        </div>

        <div className="space-y-4 xl:col-span-2">
          {selected ? (
            <ApplicationDetail applicationId={selected} onChanged={() => void queue.reload()} />
          ) : (
            <Card>
              <CardContent className="pt-6">
                <EmptyState
                  title="Select an application"
                  description="Verify documents, update the status and capture disbursement."
                />
              </CardContent>
            </Card>
          )}

          <SectionCard
            title="Follow-ups"
            description="Applications that need a call or a document nudge."
            actions={
              <CalendarClock className="size-4 text-muted-foreground" aria-hidden />
            }
          >
            {followUps.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing pending follow-up.</p>
            ) : (
              <ul className="space-y-2">
                {followUps.slice(0, 10).map((app) => (
                  <li
                    key={app.id}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {app.application_code ?? `#${app.id}`}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {app.customer?.name ?? app.customer_name ?? "Customer"} ·{" "}
                        {formatDateTime(app.updated_at ?? app.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={app.status} />
                      <Button size="sm" variant="outline" onClick={() => setSelected(app.id)}>
                        Open
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
