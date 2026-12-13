"use client";

import * as React from "react";
import Link from "next/link";
import { Activity, BadgeIndianRupee, Link2, MousePointerClick, Wallet } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorBanner,
  LoadingBlock,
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
  TableWrap,
  useResource,
} from "@/components/dashboard/shared";
import { formatDateTime, formatINR } from "@/lib/format";
import type { ReferralTracking } from "@/components/dashboard/marketplace-types";

type TrackingMeta = {
  current_page: number;
  last_page: number;
  total: number;
};

export default function PartnerReferralTrackingPage() {
  const [page, setPage] = React.useState(1);

  const tracking = useResource<{ data: ReferralTracking; meta: TrackingMeta }>(
    `/partner/marketplace/referral-tracking?page=${page}`,
  );

  const summary = tracking.data?.data.summary;
  const conversions = tracking.data?.data.conversions ?? [];
  const meta = tracking.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Referral Tracking"
        description="Clicks, conversions and the commission earned from them."
        actions={
          <>
            <RefreshButton onClick={() => void tracking.reload()} pending={tracking.loading} />
            <Button asChild variant="outline">
              <Link href="/dashboard/partner/referral">Referral services</Link>
            </Button>
          </>
        }
      />

      {tracking.error ? (
        <ErrorBanner message={tracking.error} onRetry={() => void tracking.reload()} />
      ) : null}

      {tracking.loading && !tracking.data ? (
        <LoadingBlock label="Loading referral tracking…" />
      ) : null}

      {tracking.data ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Links" value={summary?.links ?? 0} icon={Link2} />
            <StatCard label="Clicks" value={summary?.clicks ?? 0} icon={MousePointerClick} />
            <StatCard label="Conversions" value={summary?.conversions ?? 0} icon={Activity} />
            <StatCard label="Pending verification" value={summary?.pending_conversions ?? 0} />
            <StatCard
              label="Earnings"
              value={formatINR(summary?.earnings ?? "0.00")}
              icon={BadgeIndianRupee}
            />
          </div>

          <SectionCard
            title="Conversions"
            description="A conversion becomes payable only after the admin team verifies it."
          >
            {!conversions.length ? (
              <EmptyState
                title="No conversions recorded yet"
                description="Share a referral link and conversions will appear here once the provider reports them."
                action={
                  <Button asChild>
                    <Link href="/dashboard/partner/referral">Get a referral link</Link>
                  </Button>
                }
              />
            ) : (
              <>
                <TableWrap>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Service</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Eligible amount</TableHead>
                        <TableHead>Commission</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Reported</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {conversions.map((conversion) => (
                        <TableRow key={conversion.id}>
                          <TableCell className="font-medium">
                            {conversion.service ?? "—"}
                          </TableCell>
                          <TableCell>
                            <div className="min-w-0">
                              <p className="truncate">
                                {conversion.customer_name ?? "—"}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {conversion.customer_mobile ?? conversion.external_reference ?? ""}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell>
                            {formatINR(conversion.eligible_amount ?? "0.00")}
                          </TableCell>
                          <TableCell>
                            {formatINR(conversion.commission_amount ?? "0.00")}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={conversion.status} />
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatDateTime(conversion.created_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableWrap>

                {meta ? (
                  <div className="mt-4">
                    <Pager
                      currentPage={meta.current_page}
                      lastPage={meta.last_page}
                      total={meta.total}
                      onPageChange={setPage}
                    />
                  </div>
                ) : null}
              </>
            )}
          </SectionCard>

          <SectionCard
            title="How earnings are credited"
            description="Commission is never credited on a click alone."
          >
            <ol className="space-y-2 text-sm text-muted-foreground">
              <li>1. You share a referral link with your customer.</li>
              <li>2. The click is recorded against your link.</li>
              <li>3. The provider reports the conversion to SetuServe.</li>
              <li>4. The admin team verifies the conversion.</li>
              <li>5. The approved commission is credited to your Commission Wallet.</li>
            </ol>
            <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <Wallet className="size-3.5" aria-hidden />
              Credited commission appears in your Commission Wallet and Payout Requests.
            </div>
          </SectionCard>
        </>
      ) : null}
    </div>
  );
}
