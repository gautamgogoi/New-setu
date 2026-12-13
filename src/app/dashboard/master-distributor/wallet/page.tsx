"use client";

import * as React from "react";

import { masterDistributor } from "@/components/dashboard/master-distributor-api";
import { MoneyCell, money } from "@/components/dashboard/master-distributor-ui";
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

export default function MasterDistributorWalletPage() {
  const [wallet, setWallet] = React.useState<MdWalletPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setWallet(await masterDistributor.wallet());
    } catch (err) {
      setError(errorMessage(err, "Could not load the wallet."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  const main = wallet?.main_wallet;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Main Wallet"
        description="The working balance used to pay for services on behalf of your network."
        actions={<RefreshButton onClick={() => void load()} pending={loading} />}
      />

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Available balance"
          value={money(main?.balance)}
          icon={undefined}
          trend={main?.status ?? null}
        />
        <StatCard label="Total recharged" value={money(main?.total_recharged)} />
        <StatCard label="Total deducted" value={money(main?.total_deducted)} />
        <StatCard
          label="Wallet status"
          value={main?.status ?? "Not configured"}
        />
      </div>

      <SectionCard
        title="Wallet summary"
        description="The commission wallet is shown separately on the commission pages."
      >
        {loading && !wallet ? (
          <TableSkeleton rows={4} cols={3} />
        ) : !main ? (
          <EmptyState
            title="No wallet yet"
            description="A main wallet is created for your master distributor account when the admin activates it."
          />
        ) : (
          <TableWrap>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Balance</TableHead>
                  <TableHead>Total recharged</TableHead>
                  <TableHead>Total deducted</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <MoneyCell value={main.balance} />
                  <MoneyCell value={main.total_recharged} />
                  <MoneyCell value={main.total_deducted} />
                  <TableCell>
                    <StatusBadge status={main.status} />
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <SectionCard
        title="Commission summary"
        description="A quick view of the commission wallet balances."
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
                  <MoneyCell value={wallet?.commission_summary.pending} />
                  <MoneyCell value={wallet?.commission_summary.approved} />
                  <MoneyCell value={wallet?.commission_summary.credited} />
                  <MoneyCell value={wallet?.commission_summary.reversed} />
                  <MoneyCell value={wallet?.commission_summary.rejected} />
                </TableRow>
              </TableBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <p className="text-xs text-muted-foreground">
        Wallet figures are read directly from the ledger and are not estimated.
      </p>
    </div>
  );
}
