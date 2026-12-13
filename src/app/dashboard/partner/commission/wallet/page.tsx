"use client";

import * as React from "react";
import Link from "next/link";
import { HandCoins, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { toast } from "sonner";

import { apiDownload, qs } from "@/lib/api";
import { fetchCommissionStatement, fetchCommissionSummary } from "@/components/dashboard/partner-api";
import type { CommissionTotals, WalletStatementPayload } from "@/components/dashboard/partner-types";
import { formatDateTime, formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  EmptyState,
  ErrorBanner,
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
  TableSkeleton,
  TableWrap,
  useResource,
} from "@/components/dashboard/shared";

export default function PartnerCommissionWalletPage() {
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [downloading, setDownloading] = React.useState(false);

  const path = React.useMemo(
    () => `/commission/wallet-statement${qs({ from: from || undefined, to: to || undefined })}`,
    [from, to],
  );

  const statement = useResource<WalletStatementPayload>(path);
  const summary = useResource<CommissionTotals>("/commission/summary");

  const rows = statement.data?.rows ?? [];

  const download = async (format: "pdf" | "xlsx") => {
    setDownloading(true);
    try {
      await apiDownload(
        `/reports/commission/export${qs({
          format,
          date_from: from || undefined,
          date_to: to || undefined,
        })}`,
        `commission-statement.${format}`,
      );
      toast.success("Download started");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Commission Wallet"
        description="The balance of commission you can withdraw, and every credit that built it."
        actions={
          <>
            <RefreshButton onClick={() => void statement.reload()} pending={statement.loading} />
            <Button variant="outline" onClick={() => void download("pdf")} disabled={downloading}>
              PDF
            </Button>
            <Button variant="outline" onClick={() => void download("xlsx")} disabled={downloading}>
              Excel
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

      {statement.error ? (
        <ErrorBanner message={statement.error} onRetry={() => void statement.reload()} />
      ) : null}
      {summary.error ? (
        <ErrorBanner message={summary.error} onRetry={() => void summary.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Credited to wallet"
          value={formatINR(summary.data?.credited ?? 0)}
          icon={Wallet}
        />
        <StatCard
          label="Pending approval"
          value={formatINR(summary.data?.pending ?? 0)}
          icon={TrendingUp}
        />
        <StatCard label="Paid out" value={formatINR(summary.data?.paid_out ?? 0)} icon={TrendingDown} />
        <StatCard label="Reversed" value={formatINR(summary.data?.reversed ?? 0)} />
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="cw-from">From</Label>
            <Input
              id="cw-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-11 text-base"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="cw-to">To</Label>
            <Input
              id="cw-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-11 text-base"
            />
          </div>
        </CardContent>
      </Card>

      <SectionCard
        title="Commission wallet statement"
        description="Only credits that the admin team has approved appear here."
      >
        {statement.loading && !statement.data ? (
          <TableSkeleton rows={5} cols={4} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No commission credits yet"
            description="Once an approved commission is credited to your wallet it will be listed here."
          />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-4 text-sm">
              <p className="text-muted-foreground">
                Opening balance:{" "}
                <span className="font-semibold text-foreground">
                  {formatINR(statement.data?.opening_balance ?? 0)}
                </span>
              </p>
              <p className="text-muted-foreground">
                Closing balance:{" "}
                <span className="font-semibold text-foreground">
                  {formatINR(statement.data?.closing_balance ?? 0)}
                </span>
              </p>
            </div>

            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Transaction</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row, index) => (
                    <TableRow key={`${row.transaction_no ?? "row"}-${index}`}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {row.date ? formatDateTime(row.date) : "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {row.transaction_no ?? "—"}
                      </TableCell>
                      <TableCell>{row.description ?? "—"}</TableCell>
                      <TableCell className="text-right font-medium text-emerald-700">
                        +{formatINR(row.amount ?? 0)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatINR(row.balance_after ?? 0)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
