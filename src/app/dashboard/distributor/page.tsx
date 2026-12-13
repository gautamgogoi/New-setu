"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";

import { api, apiDownload, qs, type Paginated } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  Pager,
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
import { SimpleBarChart } from "@/components/dashboard/charts";
import type {
  Application,
  CommissionEntry,
  CommissionSummary,
  Partner,
  Payout,
  ReportPayload,
} from "@/components/dashboard/types";

export default function DistributorPage() {
  const [page, setPage] = React.useState(1);
  const [downloading, setDownloading] = React.useState(false);

  const members = useResource<Paginated<Partner>>(`/partners${qs({ per_page: 50, page })}`);
  const applications = useResource<Paginated<Application>>(`/applications${qs({ per_page: 50 })}`);
  const commission = useResource<Paginated<CommissionEntry>>(`/commission${qs({ per_page: 50 })}`);
  const summary = useResource<CommissionSummary>("/commission/summary");
  const payouts = useResource<Paginated<Payout>>("/wallet/payouts");
  const report = useResource<ReportPayload>("/reports/partners");

  const memberRows = members.data?.data ?? [];
  const appRows = applications.data?.data ?? [];

  const stats = React.useMemo(() => {
    const base = { total: 0, approved: 0, rejected: 0, disbursed: 0 };
    appRows.forEach((app) => {
      base.total += 1;
      const status = (app.status ?? "").toUpperCase();
      if (["APPROVED", "COMPLETED"].includes(status)) base.approved += 1;
      if (status === "REJECTED") base.rejected += 1;
      if (["DISBURSED", "COMPLETED"].includes(status)) base.disbursed += 1;
    });
    return base;
  }, [appRows]);

  const memberPerformance = React.useMemo(() => {
    const totals = new Map<string, { count: number; amount: number }>();
    appRows.forEach((app) => {
      const key = app.partner?.business_name ?? "Unassigned";
      const current = totals.get(key) ?? { count: 0, amount: 0 };
      current.count += 1;
      current.amount += app.loan_amount ?? 0;
      totals.set(key, current);
    });
    return Array.from(totals.entries())
      .map(([name, value]) => ({ label: name, count: value.count, amount: value.amount }))
      .slice(0, 10);
  }, [appRows]);

  const download = async (format: "pdf" | "xlsx") => {
    setDownloading(true);
    try {
      await apiDownload(`/reports/partners/export?format=${format}`, `network.${format}`);
      toast.success("Download started");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloading(false);
    }
  };

  const payoutRows = payouts.data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Distributor"
        description="Network members, application performance, commission and payouts."
        actions={
          <>
            <RefreshButton onClick={() => void members.reload()} pending={members.loading} />
            <Button variant="outline" onClick={() => void download("pdf")} disabled={downloading}>
              <Download className="size-4" aria-hidden />
              PDF
            </Button>
            <Button variant="outline" onClick={() => void download("xlsx")} disabled={downloading}>
              <Download className="size-4" aria-hidden />
              Excel
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Network members" value={memberRows.length} />
        <StatCard label="Applications" value={stats.total} />
        <StatCard label="Approved" value={stats.approved} />
        <StatCard label="Disbursed" value={stats.disbursed} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          id="members"
          title="Network members"
          description="Centres mapped to your distribution network."
        >
          {members.error ? (
            <ErrorBanner message={members.error} onRetry={() => void members.reload()} />
          ) : members.loading && memberRows.length === 0 ? (
            <TableSkeleton cols={4} />
          ) : memberRows.length === 0 ? (
            <EmptyState title="No network members" description="Members will appear once they join." />
          ) : (
            <>
              <TableWrap>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {memberRows.map((member) => (
                      <TableRow key={member.id}>
                        <TableCell className="font-medium">{member.business_name ?? "Unnamed"}</TableCell>
                        <TableCell className="font-mono text-xs">{member.partner_code ?? "—"}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {[member.state, member.district].filter(Boolean).join(", ") || "—"}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={member.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableWrap>
              <div className="mt-4">
                <Pager
                  currentPage={members.data?.meta.current_page ?? 1}
                  lastPage={members.data?.meta.last_page ?? 1}
                  total={members.data?.meta.total ?? 0}
                  onPageChange={setPage}
                />
              </div>
            </>
          )}
        </SectionCard>

        <SectionCard id="performance" title="Team performance" description="Applications per member.">
          {memberPerformance.length === 0 ? (
            <p className="text-sm text-muted-foreground">No application data yet.</p>
          ) : (
            <SimpleBarChart
              data={memberPerformance}
              valueKeys={["count", "value"]}
              label="Applications"
              height={260}
            />
          )}
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SectionCard id="applications" title="Application statistics" description="Outcomes across the network.">
          {applications.loading && appRows.length === 0 ? (
            <TableSkeleton rows={4} cols={3} />
          ) : appRows.length === 0 ? (
            <EmptyState title="No applications" description="Network applications will appear here." />
          ) : (
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Application</TableHead>
                    <TableHead>Member</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {appRows.slice(0, 15).map((app) => (
                    <TableRow key={app.id}>
                      <TableCell className="font-mono text-xs">
                        {app.application_code ?? `#${app.id}`}
                      </TableCell>
                      <TableCell className="text-sm">
                        {app.partner?.business_name ?? "—"}
                      </TableCell>
                      <TableCell>{formatINR(app.loan_amount ?? 0)}</TableCell>
                      <TableCell>
                        <StatusBadge status={app.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
          )}
        </SectionCard>

        <SectionCard id="commission" title="Commission distribution" description="Commission by network member.">
          {commission.loading && (commission.data?.data?.length ?? 0) === 0 ? (
            <TableSkeleton rows={4} cols={3} />
          ) : (commission.data?.data?.length ?? 0) === 0 ? (
            <EmptyState title="No commission entries" description="Commission appears once applications settle." />
          ) : (
            <>
              <dl className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-muted-foreground">Generated</dt>
                  <dd className="font-semibold">{formatINR(summary.data?.generated ?? 0)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Approved</dt>
                  <dd className="font-medium">{formatINR(summary.data?.approved ?? 0)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Credited</dt>
                  <dd className="font-medium">{formatINR(summary.data?.credited ?? 0)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Paid out</dt>
                  <dd className="font-medium">{formatINR(summary.data?.paid_out ?? 0)}</dd>
                </div>
              </dl>
              <TableWrap>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {commission.data?.data.slice(0, 15).map((entry) => (
                      <TableRow key={String(entry.id)}>
                        <TableCell className="text-sm">
                          {entry.partner?.business_name ?? (entry.partner_id ? `#${entry.partner_id}` : "—")}
                        </TableCell>
                        <TableCell>{formatINR(entry.amount ?? 0)}</TableCell>
                        <TableCell>
                          <StatusBadge status={entry.status} />
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDate(entry.created_at)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableWrap>
            </>
          )}
        </SectionCard>
      </div>

      <SectionCard id="payouts" title="Payout history" description="Requests raised to the finance team.">
        {payouts.loading ? (
          <TableSkeleton rows={4} cols={4} />
        ) : payoutRows.length === 0 ? (
          <EmptyState title="No payouts yet" description="Payout requests will appear here." />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payoutRows.map((payout) => (
                  <TableRow key={String(payout.id)}>
                    <TableCell className="text-sm">
                      {payout.partner?.business_name ?? "—"}
                    </TableCell>
                    <TableCell>{formatINR(payout.amount ?? 0)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(payout.request_date)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={payout.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <Card>
        <CardContent className="pt-6 text-sm text-muted-foreground">
          {report.data?.rows?.length
            ? `${report.data.rows.length} rows available in the partners report.`
            : "Reports can be exported from the Reports page."}
        </CardContent>
      </Card>
    </div>
  );
}
