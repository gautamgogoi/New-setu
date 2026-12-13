"use client";

import * as React from "react";
import Link from "next/link";
import { BadgeIndianRupee, CircleDollarSign, HandCoins, Wallet } from "lucide-react";

import { qs, type Paginated } from "@/lib/api";
import { fetchCommission, fetchCommissionSummary } from "@/components/dashboard/partner-api";
import type { CommissionLedgerRow, CommissionTotals } from "@/components/dashboard/partner-types";
import { formatDateTime, formatINR } from "@/lib/format";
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

const ALL = "all";

const STATUS_OPTIONS = [
  { value: ALL, label: "All statuses" },
  { value: "ELIGIBLE", label: "Eligible" },
  { value: "PENDING", label: "Pending" },
  { value: "UNDER_VERIFICATION", label: "Under verification" },
  { value: "APPROVED", label: "Approved" },
  { value: "CREDITED", label: "Credited" },
  { value: "REJECTED", label: "Rejected" },
  { value: "REVERSED", label: "Reversed" },
];

export default function PartnerCommissionPage() {
  const [status, setStatus] = React.useState(ALL);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [page, setPage] = React.useState(1);

  const path = React.useMemo(
    () =>
      `/commission${qs({
        status: status !== ALL ? status : undefined,
        date_from: from || undefined,
        date_to: to || undefined,
        page,
        per_page: 25,
      })}`,
    [status, from, to, page],
  );

  const commission = useResource<Paginated<CommissionLedgerRow>>(path);
  const summary = useResource<CommissionTotals>("/commission/summary");

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      setPage(1);
    });
  }, [status, from, to]);

  const rows = commission.data?.data ?? [];
  const meta = commission.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Commission & Earnings"
        description="Every commission entry generated against your applications."
        actions={
          <>
            <RefreshButton onClick={() => void commission.reload()} pending={commission.loading} />
            <Button asChild variant="outline">
              <Link href="/dashboard/partner/commission/wallet">
                <Wallet className="size-4" aria-hidden />
                Commission wallet
              </Link>
            </Button>
            <Button asChild>
              <Link href="/dashboard/partner/payouts">
                <HandCoins className="size-4" aria-hidden />
                Request payout
              </Link>
            </Button>
          </>
        }
      />

      {commission.error ? (
        <ErrorBanner message={commission.error} onRetry={() => void commission.reload()} />
      ) : null}
      {summary.error ? (
        <ErrorBanner message={summary.error} onRetry={() => void summary.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Generated"
          value={formatINR(summary.data?.generated ?? 0)}
          icon={BadgeIndianRupee}
        />
        <StatCard
          label="Pending approval"
          value={formatINR(summary.data?.pending ?? 0)}
          icon={CircleDollarSign}
        />
        <StatCard
          label="Credited to wallet"
          value={formatINR(summary.data?.credited ?? 0)}
          icon={Wallet}
        />
        <StatCard label="Paid out" value={formatINR(summary.data?.paid_out ?? 0)} icon={HandCoins} />
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="comm-status">Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="comm-status" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value} className="min-h-11">
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="comm-from">From</Label>
            <Input
              id="comm-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-11 text-base"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="comm-to">To</Label>
            <Input
              id="comm-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-11 text-base"
            />
          </div>
        </CardContent>
      </Card>

      <SectionCard
        title="Commission ledger"
        description="Commission is only yours once it has been approved and credited to your commission wallet."
      >
        {commission.loading && !commission.data ? (
          <TableSkeleton rows={6} cols={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No commission entries yet"
            description="Commission is generated when an application you raised completes its billing cycle."
          />
        ) : (
          <div className="space-y-4">
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Commission</TableHead>
                    <TableHead>Application</TableHead>
                    <TableHead>Basis</TableHead>
                    <TableHead className="text-right">Base amount</TableHead>
                    <TableHead className="text-right">Commission</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Credited</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="font-mono text-xs">
                        {entry.commission_no ?? `#${entry.id}`}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {entry.application_code ?? (entry.application_id ? `#${entry.application_id}` : "—")}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {entry.basis ?? "—"}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatINR(entry.base_amount ?? 0)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatINR(entry.amount ?? 0)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={entry.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {entry.credited_at ? formatDateTime(entry.credited_at) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>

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
    </div>
  );
}
