"use client";

import * as React from "react";
import Link from "next/link";
import { BadgeIndianRupee, CreditCard, TrendingDown, TrendingUp, Wallet } from "lucide-react";

import { api, qs, type Paginated } from "@/lib/api";
import { formatDateTime, formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorBanner,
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
import type { WalletPayload, WalletTransaction } from "@/components/dashboard/types";

export default function PartnerWalletPage() {
  const [page, setPage] = React.useState(1);

  const wallet = useResource<WalletPayload>(
    `/wallet${qs({ per_page: 10, page: String(page) })}`,
  );

  const data = wallet.data;
  const transactions = data?.transactions?.data ?? [];
  const meta = data?.transactions?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Main Wallet
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Balance used to pay service charges on applications.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton onClick={() => void wallet.reload()} pending={wallet.loading} />
          <Button asChild>
            <Link href="/dashboard/partner/wallet/add-money">
              <Wallet className="size-4" aria-hidden />
              Add money
            </Link>
          </Button>
        </div>
      </div>

      {wallet.error ? (
        <ErrorBanner message={wallet.error} onRetry={() => void wallet.reload()} />
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Available balance" value={formatINR(data?.balance ?? 0)} icon={Wallet} />
        <StatCard label="Total recharged" value={formatINR(data?.total_recharged ?? 0)} icon={TrendingUp} />
        <StatCard label="Total deducted" value={formatINR(data?.total_deducted ?? 0)} icon={TrendingDown} />
        <StatCard
          label="Commission available"
          value={formatINR(data?.available ?? 0)}
          icon={BadgeIndianRupee}
        />
      </div>

      <SectionCard
        title="Wallet transactions"
        description="Every recharge and service-charge deduction on your Main Wallet."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/partner/wallet/transactions">
              <CreditCard className="size-4" aria-hidden />
              View all
            </Link>
          </Button>
        }
      >
        {wallet.loading && !data ? (
          <TableSkeleton rows={5} cols={4} />
        ) : transactions.length === 0 ? (
          <EmptyState
            title="No wallet activity yet"
            description="Recharge your wallet to start paying for service charges."
            action={
              <Button asChild>
                <Link href="/dashboard/partner/wallet/add-money">Add money</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((txn: WalletTransaction) => (
                    <TableRow key={txn.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDateTime(txn.created_at)}
                      </TableCell>
                      <TableCell>{txn.description ?? "—"}</TableCell>
                      <TableCell>
                        <StatusBadge status={txn.type ?? txn.status} />
                      </TableCell>
                      <TableCell className="text-right font-medium">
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
    </div>
  );
}
