"use client";

import * as React from "react";
import { Download, RotateCcw, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";

import { api, apiDownload, qs, type Paginated } from "@/lib/api";
import { formatDateTime, formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Field,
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
  useQueryParam,
  useResource,
} from "@/components/dashboard/shared";
import type {
  CommissionEntry,
  CommissionSummary,
  Payout,
  WalletTransaction,
} from "@/components/dashboard/types";

type CommissionAction = { id: number | string; action: "approve" | "reject" | "reverse" };

export default function WalletCommissionPage() {
  const initialTab = useQueryParam("tab");
  const [tab, setTab] = React.useState(initialTab === "payouts" ? "payouts" : "charges");
  const [page, setPage] = React.useState(1);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [action, setAction] = React.useState<CommissionAction | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [downloading, setDownloading] = React.useState<string | null>(null);

  const wallet = useResource<{
    balance: number;
    total_recharged: number;
    total_deducted: number;
    total_credited_commission: number;
    total_paid: number;
    available: number;
    pending: number;
  }>("/wallet");
  const transactions = useResource<Paginated<WalletTransaction>>(
    `/wallet/transactions${qs({ page })}`,
  );
  const summary = useResource<CommissionSummary>("/commission/summary");
  const commission = useResource<Paginated<CommissionEntry>>(`/commission${qs({ page })}`);
  const statement = useResource<Paginated<WalletTransaction>>(
    `/commission/wallet-statement${qs({ from, to, page })}`,
  );
  const payouts = useResource<Paginated<Payout>>("/wallet/payouts");
  const [payoutOpen, setPayoutOpen] = React.useState(false);
  const [payoutAmount, setPayoutAmount] = React.useState("");

  const runCommissionAction = async () => {
    if (!action) return;
    setBusy(true);
    try {
      await api(`/commission/${action.id}/${action.action}`, { method: "POST", body: {} });
      toast.success(`Commission ${action.action}d`);
      setAction(null);
      await Promise.all([commission.reload(), summary.reload()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  const requestPayout = async () => {
    const value = Number(payoutAmount);
    if (!value || value <= 0) {
      toast.error("Enter a valid payout amount.");
      return;
    }
    setBusy(true);
    try {
      await api("/wallet/payouts", { method: "POST", body: { amount: value } });
      toast.success("Payout requested");
      setPayoutOpen(false);
      setPayoutAmount("");
      await payouts.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not request the payout");
    } finally {
      setBusy(false);
    }
  };

  const download = async (type: string, format: "pdf" | "xlsx") => {
    setDownloading(`${type}-${format}`);
    try {
      await apiDownload(`/reports/${type}/export?format=${format}`, `${type}.${format}`);
      toast.success("Download started");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloading(null);
    }
  };

  const walletRows = transactions.data?.data ?? [];
  const commissionRows = commission.data?.data ?? [];
  const statementRows = statement.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Wallet &amp; Commission</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Service charges collected, commission lifecycle and payout statements.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Wallet balance" value={formatINR(wallet.data?.balance ?? 0)} />
        <StatCard label="Available" value={formatINR(wallet.data?.available ?? 0)} />
        <StatCard label="Pending" value={formatINR(wallet.data?.pending ?? 0)} />
        <StatCard label="Commission credited" value={formatINR(wallet.data?.total_credited_commission ?? 0)} />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="charges">Service charges</TabsTrigger>
          <TabsTrigger value="commission">Commission</TabsTrigger>
          <TabsTrigger value="statement">Commission wallet statement</TabsTrigger>
          <TabsTrigger value="payouts">Payouts</TabsTrigger>
        </TabsList>

        <TabsContent value="charges" className="mt-4 space-y-4">
          <SectionCard
            title="Service charge transactions"
            description="Wallet debits and credits from application service charges."
            actions={
              <>
                <RefreshButton onClick={() => void transactions.reload()} pending={transactions.loading} />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void download("wallet", "pdf")}
                  disabled={downloading !== null}
                  aria-label="Download wallet report as PDF"
                >
                  <Download className="size-4" aria-hidden />
                  PDF
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void download("wallet", "xlsx")}
                  disabled={downloading !== null}
                  aria-label="Download wallet report as Excel"
                >
                  <Download className="size-4" aria-hidden />
                  Excel
                </Button>
              </>
            }
          >
            {transactions.error ? (
              <ErrorBanner message={transactions.error} onRetry={() => void transactions.reload()} />
            ) : transactions.loading && walletRows.length === 0 ? (
              <TableSkeleton cols={5} />
            ) : walletRows.length === 0 ? (
              <EmptyState title="No transactions yet" description="Wallet activity will appear here." />
            ) : (
              <>
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Description</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Balance</TableHead>
                        <TableHead>Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {walletRows.map((tx) => (
                        <TableRow key={String(tx.id)}>
                          <TableCell className="text-sm">{tx.description ?? "—"}</TableCell>
                          <TableCell>
                            <StatusBadge status={tx.type ?? "CREDIT"} />
                          </TableCell>
                          <TableCell className={tx.amount != null && tx.amount < 0 ? "text-destructive" : ""}>
                            {formatINR(tx.amount ?? 0)}
                          </TableCell>
                          <TableCell>{formatINR(tx.balance_after ?? 0)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDateTime(tx.created_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableWrap>
                <div className="mt-4">
                  <Pager
                    currentPage={transactions.data?.meta.current_page ?? 1}
                    lastPage={transactions.data?.meta.last_page ?? 1}
                    total={transactions.data?.meta.total ?? 0}
                    onPageChange={setPage}
                  />
                </div>
              </>
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="commission" className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Generated" value={formatINR(summary.data?.generated ?? 0)} />
            <StatCard label="Pending" value={formatINR(summary.data?.pending ?? 0)} />
            <StatCard label="Approved" value={formatINR(summary.data?.approved ?? 0)} />
            <StatCard label="Credited" value={formatINR(summary.data?.credited ?? 0)} />
            <StatCard label="Paid out" value={formatINR(summary.data?.paid_out ?? 0)} />
            <StatCard label="Reversed" value={formatINR(summary.data?.reversed ?? 0)} />
          </div>

          <SectionCard
            title="Commission entries"
            description="Approve, reject or reverse generated commission."
            actions={
              <>
                <RefreshButton onClick={() => void commission.reload()} pending={commission.loading} />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void download("commission", "pdf")}
                  disabled={downloading !== null}
                  aria-label="Download commission report as PDF"
                >
                  <Download className="size-4" aria-hidden />
                  PDF
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void download("commission", "xlsx")}
                  disabled={downloading !== null}
                  aria-label="Download commission report as Excel"
                >
                  <Download className="size-4" aria-hidden />
                  Excel
                </Button>
              </>
            }
          >
            {commission.error ? (
              <ErrorBanner message={commission.error} onRetry={() => void commission.reload()} />
            ) : commission.loading && commissionRows.length === 0 ? (
              <TableSkeleton cols={5} />
            ) : commissionRows.length === 0 ? (
              <EmptyState title="No commission entries" description="Commission appears once applications settle." />
            ) : (
              <TableWrap>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Partner</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {commissionRows.map((entry) => (
                      <TableRow key={String(entry.id)}>
                        <TableCell className="text-sm">
                          {entry.partner?.business_name ?? (entry.partner_id ? `#${entry.partner_id}` : "—")}
                        </TableCell>
                        <TableCell className="text-sm">{(entry.type ?? "—").replace(/_/g, " ")}</TableCell>
                        <TableCell>{formatINR(entry.amount ?? 0)}</TableCell>
                        <TableCell>
                          <StatusBadge status={entry.status} />
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDateTime(entry.created_at)}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              onClick={() => setAction({ id: entry.id, action: "approve" })}
                              aria-label="Approve commission"
                            >
                              <CheckCircle2 className="size-4" aria-hidden />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setAction({ id: entry.id, action: "reject" })}
                              aria-label="Reject commission"
                            >
                              <XCircle className="size-4" aria-hidden />
                              Reject
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => setAction({ id: entry.id, action: "reverse" })}
                              aria-label="Reverse commission"
                            >
                              <RotateCcw className="size-4" aria-hidden />
                              Reverse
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
        </TabsContent>

        <TabsContent value="statement" className="mt-4 space-y-4">
          <SectionCard
            title="Commission wallet statement"
            description="Filtered statement of commission wallet movements."
            actions={
              <>
                <RefreshButton onClick={() => void statement.reload()} pending={statement.loading} />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void download("commission", "pdf")}
                  disabled={downloading !== null}
                  aria-label="Download statement as PDF"
                >
                  <Download className="size-4" aria-hidden />
                  PDF
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void download("commission", "xlsx")}
                  disabled={downloading !== null}
                  aria-label="Download statement as Excel"
                >
                  <Download className="size-4" aria-hidden />
                  Excel
                </Button>
              </>
            }
          >
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="stmt-from">From</Label>
                <Input
                  id="stmt-from"
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="h-11 text-base"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="stmt-to">To</Label>
                <Input
                  id="stmt-to"
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="h-11 text-base"
                />
              </div>
            </div>

            {statement.error ? (
              <ErrorBanner message={statement.error} onRetry={() => void statement.reload()} />
            ) : statement.loading && statementRows.length === 0 ? (
              <TableSkeleton cols={5} />
            ) : statementRows.length === 0 ? (
              <EmptyState title="No statement entries" description="Try a different date range." />
            ) : (
              <>
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Description</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {statementRows.map((row) => (
                        <TableRow key={String(row.id)}>
                          <TableCell className="text-sm">{row.description ?? "—"}</TableCell>
                          <TableCell>
                            <StatusBadge status={row.type ?? "CREDIT"} />
                          </TableCell>
                          <TableCell>{formatINR(row.amount ?? 0)}</TableCell>
                          <TableCell>
                            <StatusBadge status={row.status} />
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDateTime(row.created_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableWrap>
                <div className="mt-4">
                  <Pager
                    currentPage={statement.data?.meta.current_page ?? 1}
                    lastPage={statement.data?.meta.last_page ?? 1}
                    total={statement.data?.meta.total ?? 0}
                    onPageChange={setPage}
                  />
                </div>
              </>
            )}
          </SectionCard>
        </TabsContent>
        <TabsContent value="payouts" className="mt-4 space-y-4">
          <SectionCard
            title="Payout requests"
            description="Withdraw available balance to your bank account."
            actions={
              <>
                <RefreshButton onClick={() => void payouts.reload()} pending={payouts.loading} />
                <Button size="sm" onClick={() => setPayoutOpen(true)}>
                  Request payout
                </Button>
              </>
            }
          >
            {payouts.error ? (
              <ErrorBanner message={payouts.error} onRetry={() => void payouts.reload()} />
            ) : payouts.loading && (payouts.data?.data?.length ?? 0) === 0 ? (
              <TableSkeleton cols={4} />
            ) : (payouts.data?.data?.length ?? 0) === 0 ? (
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
                    {payouts.data?.data.map((payout) => (
                      <TableRow key={String(payout.id)}>
                        <TableCell className="text-sm">
                          {payout.partner?.business_name ?? "—"}
                        </TableCell>
                        <TableCell>{formatINR(payout.amount ?? 0)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDateTime(payout.request_date)}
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
        </TabsContent>
      </Tabs>

      <Dialog open={payoutOpen} onOpenChange={setPayoutOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request payout</DialogTitle>
            <DialogDescription>
              Payouts are processed by the finance team after approval.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void requestPayout();
            }}
          >
            <Field label="Amount (INR)" htmlFor="payout-amount" required>
              <Input
                id="payout-amount"
                type="number"
                inputMode="numeric"
                min={1}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                className="h-11 text-base"
                required
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPayoutOpen(false)} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Requesting…" : "Request payout"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={action !== null}
        onOpenChange={(o) => !o && setAction(null)}
        title={
          action?.action === "approve"
            ? "Approve commission"
            : action?.action === "reject"
              ? "Reject commission"
              : "Reverse commission"
        }
        description={
          action
            ? `You are about to ${action.action} this commission entry. ${
                action.action === "reverse"
                  ? "Reversing will credit or debit the partner wallet accordingly."
                  : "This action is recorded in the audit log."
              }`
            : ""
        }
        confirmLabel={action ? `${action.action} commission` : "Confirm"}
        pending={busy}
        onConfirm={() => void runCommissionAction()}
      />

    </div>
  );
}
