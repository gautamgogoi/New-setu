"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronRight,
  ClipboardList,
  Copy,
  FileEdit,
  Plus,
  SlidersHorizontal,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { qs } from "@/lib/api";
import { formatDateTime, formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ApplicationActionButtons,
  ApplicationActionMenu,
  ApplicationDetailButton,
  copyToClipboard,
} from "@/components/dashboard/application-actions";
import {
  CardSkeleton,
  EmptyState,
  ErrorBanner,
  Pager,
  RefreshButton,
  SearchInput,
  SectionCard,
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
import type {
  PartnerApplication,
  PartnerApplicationFilters,
  PartnerApplicationList,
} from "@/components/dashboard/partner-types";

const ALL = "all";

type Filters = {
  search: string;
  status: string;
  serviceId: string;
  categoryId: string;
  dateFrom: string;
  dateTo: string;
  sort: string;
};

const EMPTY_FILTERS: Filters = {
  search: "",
  status: ALL,
  serviceId: ALL,
  categoryId: ALL,
  dateFrom: "",
  dateTo: "",
  sort: "latest",
};

/**
 * The summary cards shown above the list. Every figure comes from the
 * backend count query, which is scoped to the signed-in partner.
 */
const COUNT_CARDS = [
  { key: "total", label: "Total Applications", tone: "text-foreground" },
  { key: "new", label: "New Applications", tone: "text-sky-600" },
  { key: "under_review", label: "Under Review", tone: "text-orange-600" },
  { key: "action_required", label: "Action Required", tone: "text-red-600" },
  { key: "approved", label: "Approved", tone: "text-emerald-600" },
  { key: "completed", label: "Completed", tone: "text-emerald-600" },
  { key: "rejected", label: "Rejected", tone: "text-red-600" },
] as const;

export default function PartnerApplicationsPage() {
  const [filters, setFilters] = React.useState<Filters>(EMPTY_FILTERS);
  const [debounced, setDebounced] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [showFilters, setShowFilters] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(filters.search);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  const query = React.useMemo(
    () => ({
      status: filters.status !== ALL ? filters.status : undefined,
      service_id: filters.serviceId !== ALL ? filters.serviceId : undefined,
      service_category_id: filters.categoryId !== ALL ? filters.categoryId : undefined,
      date_from: filters.dateFrom || undefined,
      date_to: filters.dateTo || undefined,
      sort: filters.sort,
    }),
    [filters],
  );

  const applications = useResource<PartnerApplicationList>(
    `/partner/applications${qs({
      ...query,
      search: debounced || undefined,
      page: String(page),
      per_page: "20",
    })}`,
  );

  const filterOptions = useResource<{ data: PartnerApplicationFilters }>(
    "/partner/applications/filters",
  );

  const rows = applications.data?.data ?? [];
  const meta = applications.data?.meta;
  const counts = applications.data?.counts;
  const drafts = applications.data?.drafts;

  const update = (patch: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };

  const hasFilters =
    filters.status !== ALL ||
    filters.serviceId !== ALL ||
    filters.categoryId !== ALL ||
    filters.dateFrom !== "" ||
    filters.dateTo !== "" ||
    debounced !== "";

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setDebounced("");
    setPage(1);
  };

  const services = filterOptions.data?.data?.services ?? [];
  const categories = filterOptions.data?.data?.categories ?? [];
  const statuses = filterOptions.data?.data?.statuses ?? [];

  const visibleServices = React.useMemo(() => {
    if (filters.categoryId === ALL) return services;
    const categoryId = Number(filters.categoryId);
    return services.filter((service) => service.category_id === categoryId);
  }, [services, filters.categoryId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            My Applications
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage, track and follow up on all applications submitted by your centre.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton
            onClick={() => void applications.reload()}
            pending={applications.loading}
          />
          <Button asChild>
            <Link href="/dashboard/partner/new-application">
              <Plus className="size-4" aria-hidden />
              New application
            </Link>
          </Button>
        </div>
      </div>

      {applications.error ? (
        <ErrorBanner
          message={applications.error}
          onRetry={() => void applications.reload()}
        />
      ) : null}

      {/* Summary cards */}
      {applications.loading && !counts ? (
        <CardSkeleton count={7} />
      ) : counts ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {COUNT_CARDS.map((card) => (
            <Card key={card.key} className="gap-2 py-3">
              <CardContent className="px-3">
                <p className="truncate text-xs font-medium text-muted-foreground">
                  {card.label}
                </p>
                <p className={cn("mt-1 text-2xl font-semibold tracking-tight", card.tone)}>
                  {counts[card.key] ?? 0}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {/* Search and filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="app-search"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Search
              </label>
              <SearchInput
                id="app-search"
                value={filters.search}
                onChange={(value) => update({ search: value })}
                placeholder="Application ID, customer, mobile, service or product…"
              />
            </div>

            <div className="sm:w-52">
              <label
                htmlFor="app-status"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Status
              </label>
              <Select
                value={filters.status}
                onValueChange={(value) => update({ status: value })}
              >
                <SelectTrigger id="app-status" className="h-11 w-full text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL} className="min-h-11">
                    All Applications
                  </SelectItem>
                  {statuses.map((status) => (
                    <SelectItem key={status.code} value={status.code} className="min-h-11">
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="h-11"
                onClick={() => setShowFilters((open) => !open)}
                aria-expanded={showFilters}
              >
                <SlidersHorizontal className="size-4" aria-hidden />
                Filters
              </Button>
              {hasFilters ? (
                <Button variant="ghost" className="h-11" onClick={clearFilters}>
                  <X className="size-4" aria-hidden />
                  Clear
                </Button>
              ) : null}
            </div>
          </div>

          {showFilters ? (
            <div className="grid gap-3 border-t pt-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="app-category"
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Service category
                </label>
                <Select
                  value={filters.categoryId}
                  onValueChange={(value) =>
                    update({ categoryId: value, serviceId: ALL })
                  }
                >
                  <SelectTrigger id="app-category" className="h-11 w-full text-base">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL} className="min-h-11">
                      All categories
                    </SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={String(category.id)} className="min-h-11">
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label
                  htmlFor="app-service"
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Service
                </label>
                <Select
                  value={filters.serviceId}
                  onValueChange={(value) => update({ serviceId: value })}
                >
                  <SelectTrigger id="app-service" className="h-11 w-full text-base">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL} className="min-h-11">
                      All services
                    </SelectItem>
                    {visibleServices.map((service) => (
                      <SelectItem key={service.id} value={String(service.id)} className="min-h-11">
                        {service.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label
                  htmlFor="app-from"
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Applied from
                </label>
                <Input
                  id="app-from"
                  type="date"
                  value={filters.dateFrom}
                  onChange={(event) => update({ dateFrom: event.target.value })}
                  className="h-11 w-full text-base"
                />
              </div>

              <div>
                <label
                  htmlFor="app-to"
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Applied to
                </label>
                <Input
                  id="app-to"
                  type="date"
                  value={filters.dateTo}
                  onChange={(event) => update({ dateTo: event.target.value })}
                  className="h-11 w-full text-base"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <label
                  htmlFor="app-sort"
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Sort by
                </label>
                <Select
                  value={filters.sort}
                  onValueChange={(value) => update({ sort: value })}
                >
                  <SelectTrigger id="app-sort" className="h-11 w-full text-base sm:w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="latest" className="min-h-11">
                      Latest first
                    </SelectItem>
                    <SelectItem value="oldest" className="min-h-11">
                      Oldest first
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* The list */}
      <SectionCard
        title="Applications"
        description="Only applications raised by your centre are listed here."
        actions={
          hasFilters ? (
            <Button variant="outline" size="sm" onClick={clearFilters}>
              <X className="size-4" aria-hidden />
              Clear filters
            </Button>
          ) : null
        }
      >
        {applications.loading && !applications.data ? (
          <div className="space-y-3">
            <div className="grid gap-3 lg:hidden">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-40 animate-pulse rounded-lg border bg-muted/40" />
              ))}
            </div>
            <div className="hidden space-y-2 lg:block">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-11 animate-pulse rounded-md bg-muted/40" />
              ))}
            </div>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={hasFilters ? "No applications match these filters" : "No applications yet"}
            description={
              hasFilters
                ? "Try a different search term or clear the filters."
                : "Start a new service application from the marketplace."
            }
            action={
              hasFilters ? (
                <Button variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : (
                <Button asChild>
                  <Link href="/dashboard/partner/new-application">New application</Link>
                </Button>
              )
            }
          />
        ) : (
          <div className="space-y-4">
            {/* Mobile: one card per application */}
            <div className="grid gap-3 lg:hidden">
              {rows.map((application) => (
                <ApplicationCard
                  key={application.id}
                  application={application}
                  onDone={() => void applications.reload()}
                />
              ))}
            </div>

            {/* Desktop: the full table with an Actions column */}
            <div className="hidden lg:block">
              <TableWrap>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[190px]">Application ID</TableHead>
                      <TableHead className="min-w-[160px]">Customer</TableHead>
                      <TableHead className="min-w-[220px]">Service</TableHead>
                      <TableHead className="min-w-[140px]">Category</TableHead>
                      <TableHead className="min-w-[130px]">Applied on</TableHead>
                      <TableHead className="min-w-[120px] text-right">Service charge</TableHead>
                      <TableHead className="min-w-[150px]">Status</TableHead>
                      <TableHead className="min-w-[150px]">Last updated</TableHead>
                      <TableHead className="min-w-[220px] text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((application) => (
                      <TableRow key={application.id}>
                        <TableCell>
                          <ApplicationIdCell application={application} />
                        </TableCell>
                        <TableCell>
                          <span className="font-medium">
                            {application.customer?.name ?? "—"}
                          </span>
                          {application.customer?.mobile ? (
                            <span className="block text-xs text-muted-foreground">
                              {application.customer.mobile}
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          {/* The service name is never truncated. */}
                          <span className="font-medium leading-snug">
                            {application.service?.name ?? "—"}
                          </span>
                          {application.product?.name ? (
                            <span className="block text-xs text-muted-foreground">
                              {application.product.name}
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {application.service?.category ?? "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {formatDateTime(application.created_at)}
                        </TableCell>
                        <TableCell className="text-right font-medium whitespace-nowrap">
                          {formatINR(application.financial?.service_charge ?? 0)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge
                            status={application.status}
                            label={application.status_label}
                          />
                          {application.action_required ? (
                            <span className="mt-1 block text-xs font-medium text-red-600">
                              Action required
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {formatDateTime(application.updated_at)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-2">
                            <ApplicationDetailButton application={application} />
                            <ApplicationActionMenu
                              application={application}
                              actions={application.actions}
                              onDone={() => void applications.reload()}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableWrap>
            </div>

            {meta ? (
              <Pager
                currentPage={meta.current_page}
                lastPage={meta.last_page}
                total={meta.total}
                onPageChange={setPage}
              />
            ) : null}
          </div>
        )}
      </SectionCard>

      {/* The draft reminder */}
      {drafts && drafts.count > 0 ? (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <FileEdit className="mt-0.5 size-5 shrink-0 text-amber-600" aria-hidden />
              <div>
                <p className="text-sm font-medium">
                  {drafts.count} draft{drafts.count === 1 ? "" : "s"} waiting to be finished
                </p>
                {drafts.most_recent ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Most recent draft: {drafts.most_recent.title ?? "Untitled draft"} · saved{" "}
                    {formatDateTime(drafts.most_recent.last_saved_at)}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {drafts.most_recent ? (
                <Button asChild size="sm">
                  <Link
                    href={`/dashboard/partner/new-application?draft=${drafts.most_recent.id}`}
                  >
                    Continue application
                    <ChevronRight className="size-4" aria-hidden />
                  </Link>
                </Button>
              ) : null}
              <Button asChild variant="outline" size="sm">
                <Link href={drafts.list_url}>View all drafts</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

/**
 * The application ID cell. The full ID is always visible and it can be
 * copied with one tap.
 */
function ApplicationIdCell({ application }: { application: PartnerApplication }) {
  const [copied, setCopied] = React.useState(false);

  const copy = async () => {
    const ok = await copyToClipboard(application.application_code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <span className="font-mono text-xs leading-tight break-all">
        {application.application_code}
      </span>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => void copy()}
        aria-label={`Copy application ID ${application.application_code}`}
        className="shrink-0"
      >
        <Copy className={cn("size-3.5", copied && "text-emerald-600")} aria-hidden />
      </Button>
    </div>
  );
}

/**
 * One application card on mobile.
 */
function ApplicationCard({
  application,
  onDone,
}: {
  application: PartnerApplication;
  onDone: () => void;
}) {
  const commission = application.financial?.commission;

  return (
    <Card className="gap-3 py-4">
      <CardContent className="space-y-3 px-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {/* The service name is never truncated. */}
            <p className="text-sm leading-snug font-semibold">
              {application.service?.name ?? "—"}
            </p>
            {application.product?.name ? (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {application.product.name}
              </p>
            ) : null}
            {application.service?.category ? (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {application.service.category}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-start gap-2">
            <StatusBadge
              status={application.status}
              label={application.status_label}
            />
            <ApplicationActionMenu
              application={application}
              actions={application.actions}
              onDone={onDone}
              align="end"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ClipboardList className="size-3.5" aria-hidden />
            {application.customer?.name ?? "—"}
          </span>
          <span>{formatDateTime(application.created_at)}</span>
          {application.customer?.mobile ? (
            <span>{application.customer.mobile}</span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div className="text-xs">
            <p className="text-muted-foreground">Service charge</p>
            <p className="text-sm font-semibold">
              {formatINR(application.financial?.service_charge ?? 0)}
            </p>
          </div>
          {commission ? (
            <div className="text-xs">
              <p className="text-muted-foreground">{commission.label}</p>
              <p className="text-sm font-semibold">
                {commission.text ?? "—"}
                {commission.verification_note ? (
                  <span className="ml-1 font-normal text-muted-foreground">
                    {commission.verification_note}
                  </span>
                ) : null}
              </p>
            </div>
          ) : null}
        </div>

        {application.action_required ? (
          <p className="flex items-center gap-1.5 rounded-md bg-red-50 px-2.5 py-2 text-xs font-medium text-red-700">
            <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
            Action required
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <ApplicationDetailButton application={application} className="flex-1" />
          <ApplicationActionButtons application={application} />
        </div>
      </CardContent>
    </Card>
  );
}
