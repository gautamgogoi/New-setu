"use client";

import * as React from "react";
import { Download, Receipt } from "lucide-react";
import { toast } from "sonner";

import { apiDownload, qs } from "@/lib/api";
import { fetchWalletTransactions } from "@/components/dashboard/partner-api";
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

const WALLET_TYPES = [
  { value: "main", label: "Main Wallet" },
  { value: "commission", label: "Commission Wallet" },
];

const DIRECTIONS = [
  { value: "credit", label: "Credit" },
  { value: "debit", label: "Debit" },
];

export default function PartnerWalletTransactionsPage() {
  const [walletType, setWalletType] = React.useState("main");
  const [direction, setDirection] = React.useState(ALL);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [downloading, setDownloading] = React.useState(false);

  const path = React.useMemo(
    () =>
      `/wallet/transactions${qs({
        wallet_type: walletType,
        direction: direction !== ALL ? direction : undefined,
        date_from: from || undefined,
        date_to: to || undefined,
        page,
        per_page: 25,
      })}`,
    [walletType, direction, from, to, page],
  );

  const transactions = useResource<Awaited<ReturnType<typeof fetchWalletTransactions>>>(path);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      setPage(1);
    });
  }, [walletType, direction, from, to]);

  const rows = transactions.data?.data ?? [];
  const meta = transactions.data?.meta;

  const download = async () => {
    setDownloading(true);
    try {
      await apiDownload(
        `/reports/wallet/export${qs({
          format: "xlsx",
          date_from: from || undefined,
          date_to: to || undefined,
        })}`,
        "wallet-transactions.xlsx",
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
        title="Wallet Transactions"
        description="Every credit and debit on your Main and Commission wallets."
        actions={
          <>
            <RefreshButton onClick={() => void transactions.reload()} pending={transactions.loading} />
            <Button variant="outline" onClick={() => void download()} disabled={downloading}>
              <Download className="size-4" aria-hidden />
              {downloading ? "Preparing…" : "Export"}
            </Button>
          </>
        }
      />

      {transactions.error ? (
        <ErrorBanner message={transactions.error} onRetry={() => void transactions.reload()} />
      ) : null}

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="txn-wallet">Wallet</Label>
            <Select value={walletType} onValueChange={setWalletType}>
              <SelectTrigger id="txn-wallet" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WALLET_TYPES.map((option) => (
                  <SelectItem key={option.value} value={option.value} className="min-h-11">
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="txn-direction">Direction</Label>
            <Select value={direction} onValueChange={setDirection}>
              <SelectTrigger id="txn-direction" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL} className="min-h-11">
                  All directions
                </SelectItem>
                {DIRECTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value} className="min-h-11">
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="txn-from">From</Label>
            <Input
              id="txn-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-11 text-base"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="txn-to">To</Label>
            <Input
              id="txn-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-11 text-base"
            />
          </div>
        </CardContent>
      </Card>

      <SectionCard
        title="Ledger"
        description="Amounts are shown exactly as they were recorded on the ledger."
      >
        {transactions.loading && !transactions.data ? (
          <TableSkeleton rows={6} cols={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No transactions found"
            description="Change the filters, or recharge your wallet to see the first entry."
          />
        ) : (
          <div className="space-y-4">
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Transaction</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((txn) => (
                    <TableRow key={txn.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDateTime(txn.created_at)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {txn.transaction_no ?? `#${txn.id}`}
                      </TableCell>
                      <TableCell>{txn.description ?? "—"}</TableCell>
                      <TableCell>
                        <StatusBadge status={txn.type ?? undefined} />
                      </TableCell>
                      <TableCell
                        className={`text-right font-medium ${
                          txn.direction === "credit" ? "text-emerald-700" : "text-foreground"
                        }`}
                      >
                        {txn.direction === "credit" ? "+" : "−"}
                        {formatINR(txn.amount ?? 0)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatINR(txn.balance_after ?? 0)}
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

      <Card>
        <CardContent className="flex items-start gap-3 p-4 text-sm text-muted-foreground">
          <Receipt className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            A debit on the Main Wallet is a service charge. A credit is either a verified
            recharge or a commission credit that the admin team has approved.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
