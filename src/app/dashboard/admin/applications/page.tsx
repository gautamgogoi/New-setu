"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";

import { qs, type Paginated } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Pager,
  RefreshButton,
  SearchInput,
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
import { ApplicationDetail, APPLICATION_STATUSES } from "@/components/dashboard/application-detail";
import type { Application, Service } from "@/components/dashboard/types";

export default function AdminApplicationsPage() {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("ALL");
  const [serviceId, setServiceId] = React.useState("ALL");
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<number | null>(null);

  const services = useResource<Paginated<Service>>("/services?per_page=100");
  const list = useResource<Paginated<Application>>(
    `/applications${qs({
      search: search.trim(),
      status: status === "ALL" ? "" : status,
      service_id: serviceId === "ALL" ? "" : serviceId,
      page,
    })}`,
  );

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      setPage(1);
    });
  }, [search, status, serviceId]);

  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Applications</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Review, verify documents and track disbursements.
              </p>
            </div>
            <RefreshButton onClick={() => void list.reload()} pending={list.loading} />
          </div>

          <Card>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="app-search">Search</Label>
                  <SearchInput
                    id="app-search"
                    value={search}
                    onChange={setSearch}
                    placeholder="Application code or customer…"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="app-status">Status</Label>
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger id="app-status" className="h-11 w-full">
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
                <div className="flex flex-col gap-2">
                  <Label htmlFor="app-service">Service</Label>
                  <Select value={serviceId} onValueChange={setServiceId}>
                    <SelectTrigger id="app-service" className="h-11 w-full">
                      <SelectValue placeholder="All services" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All services</SelectItem>
                      {(services.data?.data ?? []).map((s) => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.name ?? `Service ${s.id}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {list.error ? (
                <ErrorBanner message={list.error} onRetry={() => void list.reload()} />
              ) : null}

              {list.loading && rows.length === 0 ? (
                <TableSkeleton cols={5} />
              ) : rows.length === 0 ? (
                <EmptyState
                  title="No applications found"
                  description="Adjust the filters to see more applications."
                />
              ) : (
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Application</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Partner</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Open</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((app) => (
                        <TableRow key={app.id}>
                          <TableCell className="font-mono text-xs">
                            {app.application_code ?? `#${app.id}`}
                          </TableCell>
                          <TableCell>{app.customer?.name ?? app.customer_name ?? "—"}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {app.partner?.business_name ?? "—"}
                          </TableCell>
                          <TableCell>{formatINR(app.loan_amount ?? 0)}</TableCell>
                          <TableCell>
                            <StatusBadge status={app.status} />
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
              )}

              <Pager
                currentPage={meta?.current_page ?? 1}
                lastPage={meta?.last_page ?? 1}
                total={meta?.total ?? 0}
                onPageChange={setPage}
              />
            </CardContent>
          </Card>
        </div>

        <div className="w-full lg:max-w-xl">
          {selected ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Application review</p>
                <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>
                  Close
                </Button>
              </div>
              <ApplicationDetail
                applicationId={selected}
                onChanged={() => void list.reload()}
              />
            </div>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 pt-8 text-center">
                <RefreshCw className="size-6 text-muted-foreground" aria-hidden />
                <p className="text-sm text-muted-foreground">
                  Select an application to see responses, documents and the status timeline.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
