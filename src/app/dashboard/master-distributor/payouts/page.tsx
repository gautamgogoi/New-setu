"use client";

import * as React from "react";
import { toast } from "sonner";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { MoneyCell } from "@/components/dashboard/master-distributor-ui";
import type { MdPayout } from "@/components/dashboard/master-distributor-types";
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  PageHeader,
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
  errorMessage,
} from "@/components/dashboard/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTime } from "@/lib/format";

export default function MasterDistributorPayoutsPage() {
  const [rows, setRows] = React.useState<MdPayout[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [amount, setAmount] = React.useState("");
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [requesting, setRequesting] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await masterDistributor.payouts());
    } catch (err) {
      setError(errorMessage(err, "Could not load the payout requests."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const request = async () => {
    setRequesting(true);
    try {
      await masterDistributor.requestPayout(amount);
      toast.success("Payout request submitted.");
      setAmount("");
      setConfirmOpen(false);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, "Could not request the payout."));
    } finally {
      setRequesting(false);
    }
  };

  const totals = React.useMemo(() => {
    const list = rows ?? [];
    const pending = list
      .filter((row) => ["pending", "requested"].includes((row.status ?? "").toLowerCase()))
      .reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
    const paid = list
      .filter((row) => ["paid", "completed"].includes((row.status ?? "").toLowerCase()))
      .reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
    return { count: list.length, pending: pending.toFixed(2), paid: paid.toFixed(2) };
  }, [rows]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payout Requests"
        description="Withdraw your commission balance to the registered bank account."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Requests" value={totals.count} />
        <StatCard label="Pending" value={totals.pending} />
        <StatCard label="Paid out" value={totals.paid} />
      </div>

      <SectionCard
        title="Request a payout"
        description="The amount is paid to the bank account on your master distributor profile."
      >
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[240px_auto]">
          <div className="space-y-2">
            <Label htmlFor="md-payout-amount">
              Amount<span className="text-destructive"> *</span>
            </Label>
            <Input
              id="md-payout-amount"
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0.00"
            />
          </div>
          <Button
            onClick={() => {
              if (!amount || Number(amount) <= 0) {
                toast.error("Enter an amount greater than zero.");
                return;
              }
              setConfirmOpen(true);
            }}
          >
            Request payout
          </Button>
        </div>
      </SectionCard>

      <SectionCard title="Payout history" description="Every payout request raised from this account.">
        {loading && !rows ? (
          <TableSkeleton rows={6} cols={6} />
        ) : (rows?.length ?? 0) === 0 ? (
          <EmptyState
            title="No payout requests"
            description="Your payout requests will appear here once you raise one."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Payout no.</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Bank</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs">
                      {row.payout_no ?? `#${row.id}`}
                    </TableCell>
                    <MoneyCell value={row.amount} />
                    <TableCell className="text-sm">
                      {row.bank_name ?? "—"}
                      {row.bank_ifsc ? (
                        <span className="block text-xs text-muted-foreground">{row.bank_ifsc}</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDateTime(row.requested_at)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDateTime(row.paid_at)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {row.payment_reference ?? "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm payout request"
        description={`Request a payout of ${amount || "0.00"}. The request is reviewed by the finance team before it is paid.`}
        confirmLabel="Submit request"
        destructive={false}
        pending={requesting}
        onConfirm={request}
      />
    </div>
  );
}
