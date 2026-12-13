"use client";

import * as React from "react";
import { HandCoins, Landmark } from "lucide-react";
import { toast } from "sonner";

import { qs, type Paginated } from "@/lib/api";
import { fetchCommissionSummary, fetchPayouts, requestPayout } from "@/components/dashboard/partner-api";
import type { CommissionPayoutRow, CommissionTotals } from "@/components/dashboard/partner-types";
import { formatDateTime, formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  Field,
  InlineError,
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
  { value: "requested", label: "Requested" },
  { value: "paid", label: "Paid" },
  { value: "rejected", label: "Rejected" },
];

export default function PartnerPayoutsPage() {
  const [status, setStatus] = React.useState(ALL);
  const [page, setPage] = React.useState(1);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [amount, setAmount] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const payouts = useResource<Paginated<CommissionPayoutRow>>(
    `/commission/payouts${qs({
      status: status !== ALL ? status : undefined,
      page,
      per_page: 20,
    })}`,
  );
  const summary = useResource<CommissionTotals>("/commission/summary");

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      setPage(1);
    });
  }, [status]);

  const rows = payouts.data?.data ?? [];
  const meta = payouts.data?.meta;
  const available = summary.data?.credited ?? "0.00";

  const submit = async () => {
    const value = Number(amount);
    if (!value || value <= 0) {
      setFormError("Enter an amount greater than zero.");
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const result = await requestPayout(value);
      toast.success(result.message ?? "Payout request submitted.");
      setDialogOpen(false);
      setAmount("");
      await Promise.all([payouts.reload(), summary.reload()]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not submit the payout request.";
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payout Requests"
        description="Ask for your credited commission to be paid to your registered bank account."
        actions={
          <>
            <RefreshButton onClick={() => void payouts.reload()} pending={payouts.loading} />
            <Button
              onClick={() => {
                setFormError(null);
                setDialogOpen(true);
              }}
            >
              <HandCoins className="size-4" aria-hidden />
              Request payout
            </Button>
          </>
        }
      />

      {payouts.error ? (
        <ErrorBanner message={payouts.error} onRetry={() => void payouts.reload()} />
      ) : null}
      {summary.error ? (
        <ErrorBanner message={summary.error} onRetry={() => void summary.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Available to withdraw" value={formatINR(available)} icon={Landmark} />
        <StatCard label="Paid out" value={formatINR(summary.data?.paid_out ?? 0)} />
        <StatCard label="Pending approval" value={formatINR(summary.data?.pending ?? 0)} />
      </div>

      <SectionCard
        title="Payout history"
        description="Each request is reviewed by the finance team before it is paid."
      >
        {payouts.loading && !payouts.data ? (
          <TableSkeleton rows={4} cols={5} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No payout requests yet"
            description="Request a payout once your commission wallet has a credited balance."
            action={
              <Button
                onClick={() => {
                  setFormError(null);
                  setDialogOpen(true);
                }}
              >
                <HandCoins className="size-4" aria-hidden />
                Request payout
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Payout</TableHead>
                    <TableHead>Bank account</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Requested</TableHead>
                    <TableHead>Paid</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((payout) => (
                    <TableRow key={payout.id}>
                      <TableCell className="font-mono text-xs">
                        {payout.payout_no ?? `#${payout.id}`}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {payout.bank_name ?? "—"}
                        {payout.bank_account_number ? (
                          <span className="block font-mono text-xs">
                            ••••{String(payout.bank_account_number).slice(-4)}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatINR(payout.amount ?? 0)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={(payout.status ?? "").toUpperCase()} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDateTime(payout.created_at)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {payout.paid_at ? formatDateTime(payout.paid_at) : "—"}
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request a payout</DialogTitle>
            <DialogDescription>
              The amount is paid to the bank account registered on your centre. Only credited
              commission can be withdrawn.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <Field label="Amount (INR)" htmlFor="payout-amount" required>
              <Input
                id="payout-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min={1}
                max={Number(available) || undefined}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="h-11 text-base"
              />
            </Field>

            <p className="text-sm text-muted-foreground">
              Available balance:{" "}
              <span className="font-semibold text-foreground">{formatINR(available)}</span>
            </p>

            {formError ? <InlineError message={formError} /> : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button onClick={() => void submit()} disabled={submitting || !amount.trim()}>
              {submitting ? "Submitting…" : "Submit request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
