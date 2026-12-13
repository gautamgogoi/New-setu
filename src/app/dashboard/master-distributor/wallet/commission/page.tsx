"use client";

import * as React from "react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { MoneyStat, money } from "@/components/dashboard/master-distributor-ui";
import type { MdWalletPayload } from "@/components/dashboard/master-distributor-types";
import {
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

export default function MasterDistributorCommissionWalletPage() {
  const [wallet, setWallet] = React.useState<MdWalletPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setWallet(await masterDistributor.wallet());
    } catch (err) {
      setError(errorMessage(err, "Could not load the commission wallet."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const commission = wallet?.commission_wallet;
  const summary = wallet?.commission_summary;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Commission Wallet"
        description="Commission earned by your master distributor account, by state."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Commission balance" value={money(commission?.balance)} />
        <StatCard label="Total credited" value={money(commission?.total_credited)} />
        <StatCard label="Total paid" value={money(commission?.total_paid)} />
        <StatCard label="Wallet status" value={commission?.status ?? "Not configured"} />
      </div>

      <SectionCard
        title="Commission by state"
        description="How much commission is pending, approved, credited, reversed or rejected."
      >
        {loading && !wallet ? (
          <TableSkeleton rows={2} cols={5} />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pending</TableHead>
                  <TableHead>Approved</TableHead>
                  <TableHead>Credited</TableHead>
                  <TableHead>Reversed</TableHead>
                  <TableHead>Rejected</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="tabular-nums">{money(summary?.pending)}</TableCell>
                  <TableCell className="tabular-nums">{money(summary?.approved)}</TableCell>
                  <TableCell className="tabular-nums font-semibold">
                    {money(summary?.credited)}
                  </TableCell>
                  <TableCell className="tabular-nums">{money(summary?.reversed)}</TableCell>
                  <TableCell className="tabular-nums">{money(summary?.rejected)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <SectionCard
        title="Wallet ledger"
        description="The commission wallet balance is derived from the commission transactions."
      >
        {!commission ? (
          <EmptyState
            title="No commission wallet"
            description="A commission wallet is created when the admin activates your account."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <MoneyStat label="Balance" value={commission.balance} />
            <MoneyStat label="Credited" value={commission.total_credited} />
            <MoneyStat label="Paid out" value={commission.total_paid} />
          </div>
        )}
      </SectionCard>

      <SectionCard title="Wallet status" description="The current state of the commission wallet.">
        <TableWrap>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Wallet</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Commission wallet</TableCell>
                <TableCell>
                  <StatusBadge status={commission?.status} />
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableWrap>
      </SectionCard>
    </div>
  );
}
